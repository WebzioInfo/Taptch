import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import fs from 'fs';
import path from 'path';
import * as schema from '../database/schema';
import { AdminService } from '../modules/admin/admin.service';
import { ActivityLogService } from '../modules/admin/activity-log.service';

describe('AdminService.getOrderById — Order Details Data Completeness', () => {
  let db: any;
  let adminService: AdminService;

  beforeAll(async () => {
    const pglite = new PGlite();
    db = drizzle(pglite, { schema });

    const migrationsDir = path.resolve(__dirname, '../database/migrations');
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      await pglite.exec(migrationSql);
    }

    const dbService = { db } as any;
    const redisStub = {
      get: async () => null,
      set: async () => undefined,
      del: async () => undefined,
    } as any;
    const activityLog = new ActivityLogService(dbService);
    adminService = new AdminService(dbService, redisStub, activityLog);

    // Seed user (business account)
    await db.insert(schema.users).values({
      id: 'usr_ord_1',
      name: 'Priya Sharma',
      email: 'priya@essar.example.com',
      phoneNumber: '+91 98765 43210',
      accountType: 'business',
      business: 'Essar Enterprises',
      systemRole: 'user',
      status: 'active',
    });

    // Seed profile
    await db.insert(schema.profiles).values({
      id: 'prof_ord_1',
      ownerId: 'usr_ord_1',
      profileType: 'business',
      slug: 'priya-essar',
      displayName: 'Priya Sharma — Essar',
      status: 'published',
    });

    // Seed 2 card products
    await db.insert(schema.cardProducts).values([
      {
        id: 'prod_metal_gold',
        name: 'Obsidian Metal NFC Card',
        slug: 'obsidian-metal-nfc-card',
        description: 'Brushed metal NFC card',
        basePrice: 2499,
        material: 'metal',
        colorName: 'Brushed Gold',
        color: '#D4AF37',
        finish: 'brushed-metal',
        imageUrl: 'https://cdn.example.com/metal-gold.png',
      },
      {
        id: 'prod_pvc_matte',
        name: 'Matte Black PVC Card',
        slug: 'matte-black-pvc-card',
        description: 'Matte PVC NFC card',
        basePrice: 799,
        material: 'pvc',
        colorName: 'Matte Black',
        color: '#121216',
        finish: 'solid-matte',
        imageUrl: 'https://cdn.example.com/pvc-black.png',
      },
    ]);

    // Seed Razorpay multi-item order
    await db.insert(schema.orders).values({
      id: 'ord_multi_1',
      orderNumber: 'ORD-2026-9001',
      orderType: 'standard',
      userId: 'usr_ord_1',
      profileId: 'prof_ord_1',
      material: 'metal',
      quantity: 2,
      shippingAddress: {
        recipientName: 'Priya Sharma',
        phone: '+91 98765 43210',
        street: '42 MG Road',
        addressLine2: 'Suite 300',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        country: 'India',
      },
      orderStatus: 'CARD_PRODUCTION',
      paymentStatus: 'PAID',
      paymentMethod: 'razorpay',
      paymentReference: 'pay_RzpTest12345',
      subtotal: 3000,
      shippingCost: 99,
      taxAmount: 540,
      totalAmount: 3639,
      currency: 'INR',
      courierName: 'BlueDart',
      trackingNumber: 'BD-998877',
    });

    // Seed 2 order items (sum = 3298, order.subtotal = 3000 => discount = 298)
    await db.insert(schema.orderItems).values([
      {
        id: 'item_1',
        orderId: 'ord_multi_1',
        productId: 'prod_metal_gold',
        productName: 'Obsidian Metal NFC Card',
        variantName: 'Brushed Gold Edition',
        unitPrice: 2499,
        quantity: 1,
        total: 2499,
        designSnapshotJson: JSON.stringify({
          cardName: 'PRIYA SHARMA',
          cardTitle: 'Managing Director',
        }),
        previewFrontUrl: 'https://cdn.example.com/custom-front-1.png',
        profileId: 'prof_ord_1',
      },
      {
        id: 'item_2',
        orderId: 'ord_multi_1',
        productId: 'prod_pvc_matte',
        productName: 'Matte Black PVC Card',
        variantName: 'Matte Black',
        unitPrice: 799,
        quantity: 1,
        total: 799,
        designSnapshotJson: '{}',
      },
    ]);

    // Seed 2 allocated cards: 1 assigned, 1 unassigned (no cardCode yet)
    await db.insert(schema.purchasedCards).values([
      {
        id: 'pcard_1',
        orderId: 'ord_multi_1',
        orderItemId: 'item_1',
        unitIndex: 1,
        userId: 'usr_ord_1',
        productId: 'prod_metal_gold',
        productName: 'Obsidian Metal NFC Card',
        variantName: 'Brushed Gold Edition',
        material: 'metal',
        colorName: 'Brushed Gold',
        color: '#D4AF37',
        cardCode: 'TP-GOLD-01',
        status: 'ASSIGNED',
        profileAssignmentStatus: 'PROFILE_ATTACHED',
        profileId: 'prof_ord_1',
        profileUsername: 'priya-essar',
        redirectToken: 'tok_gold_01',
      },
      {
        id: 'pcard_2',
        orderId: 'ord_multi_1',
        orderItemId: 'item_2',
        unitIndex: 2,
        userId: 'usr_ord_1',
        productId: 'prod_pvc_matte',
        productName: 'Matte Black PVC Card',
        variantName: 'Matte Black',
        material: 'pvc',
        colorName: 'Matte Black',
        color: '#121216',
        cardCode: null,
        status: 'UNASSIGNED',
        profileAssignmentStatus: 'AWAITING_PROFILE',
        profileId: null,
        redirectToken: null,
      },
    ]);

    await db.insert(schema.payments).values({
      id: 'pay_1',
      orderId: 'ord_multi_1',
      userId: 'usr_ord_1',
      paymentMethod: 'razorpay',
      amount: 3639,
      currency: 'INR',
      status: 'PAID',
      gatewayPaymentId: 'pay_RzpTest12345',
    });

    await db.insert(schema.orderStatusHistory).values({
      id: 'hist_1',
      orderId: 'ord_multi_1',
      status: 'CARD_PRODUCTION',
      title: 'Card in Production',
      description: 'Laser engraving queued.',
    });

    // Seed COD order
    await db.insert(schema.orders).values({
      id: 'ord_cod_1',
      orderNumber: 'ORD-2026-9002',
      orderType: 'standard',
      userId: 'usr_ord_1',
      material: 'pvc',
      quantity: 1,
      shippingAddress: {
        recipientName: 'Priya Sharma',
        phone: '+91 98765 43210',
        street: '42 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        country: 'India',
      },
      orderStatus: 'ORDER_CONFIRMED',
      paymentStatus: 'COD_PENDING',
      paymentMethod: 'cod',
      subtotal: 799,
      shippingCost: 0,
      taxAmount: 144,
      totalAmount: 943,
      currency: 'INR',
    });
  });

  it('returns complete customer, multi-item, allocated card, payment, shipping, and financial breakdown', async () => {
    const detail = await adminService.getOrderById('ord_multi_1');

    // Customer
    expect(detail.user.name).toBe('Priya Sharma');
    expect(detail.user.phoneNumber).toBe('+91 98765 43210');
    expect(detail.user.accountType).toBe('business');
    expect(detail.user.business).toBe('Essar Enterprises');

    // Items with product snapshots & customization
    expect(detail.items).toHaveLength(2);
    expect(detail.items[0].material).toBe('metal');
    expect(detail.items[0].colorName).toBe('Brushed Gold');
    expect(detail.items[0].finish).toBe('brushed-metal');
    expect(detail.items[0].customization?.cardName).toBe('PRIYA SHARMA');
    expect(detail.items[0].cards).toHaveLength(1);
    expect(detail.items[0].cards[0].cardCode).toBe('TP-GOLD-01');
    expect(detail.items[0].cards[0].profile?.slug).toBe('priya-essar');

    // Unassigned card without cardCode must not have an invented cardUrl
    expect(detail.items[1].material).toBe('pvc');
    expect(detail.items[1].cards).toHaveLength(1);
    expect(detail.items[1].cards[0].cardCode).toBeNull();
    expect(detail.items[1].cards[0].cardUrl).toBeNull();
    expect(detail.items[1].cards[0].profile).toBeNull();

    // Financial breakdown
    expect(detail.subtotal).toBe(3000);
    expect(detail.discountAmount).toBe(298);
    expect(detail.shippingCost).toBe(99);
    expect(detail.taxAmount).toBe(540);
    expect(detail.totalAmount).toBe(3639);

    // Payment & Timeline
    expect(detail.payment?.gatewayPaymentId).toBe('pay_RzpTest12345');
    expect(detail.statusHistory).toHaveLength(1);
  });

  it('handles COD orders cleanly without misleading gateway payment fields', async () => {
    const detail = await adminService.getOrderById('ord_cod_1');

    expect(detail.paymentMethod).toBe('cod');
    expect(detail.paymentStatus).toBe('COD_PENDING');
    expect(detail.paymentReference).toBeNull();
    expect(detail.payment).toBeNull();
    expect(detail.assignedCards).toEqual([]);
  });
});
