import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { BadRequestException, ConflictException } from '@nestjs/common';
import * as schema from '../database/schema';
import { AdminService } from '../modules/admin/admin.service';
import { ActivityLogService } from '../modules/admin/activity-log.service';
import type { ActorContext } from '../common/types';

describe('Admin Order Status Workflow — Strict Sequential Progression, Cancellation & Concurrency', () => {
  let db: any;
  let adminService: AdminService;
  const admin1: ActorContext = { userId: 'adm_wf_1', orgId: null, role: 'super_admin', isAdmin: true };
  const admin2: ActorContext = { userId: 'adm_wf_2', orgId: null, role: 'admin', isAdmin: true };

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

    await db.insert(schema.users).values([
      { id: 'adm_wf_1', name: 'Admin One', email: 'adm1@taptch.test', systemRole: 'super_admin', status: 'active' },
      { id: 'adm_wf_2', name: 'Admin Two', email: 'adm2@taptch.test', systemRole: 'support_admin', status: 'active' },
      { id: 'cust_wf_1', name: 'Customer One', email: 'cust1@taptch.test', systemRole: 'user', status: 'active' },
    ]);
  });

  const baseShipping = {
    recipientName: 'Customer One',
    phone: '+91 98765 00001',
    street: '10 Residency Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560025',
    country: 'India',
  };

  it('Test A: enforces full sequential progression CONFIRMED -> CARD_PRODUCTION -> CARD_READY -> DISPATCHED -> DELIVERED (terminal)', async () => {
    await db.insert(schema.orders).values({
      id: 'ord_seq_1',
      orderNumber: 'ORD-SEQ-001',
      userId: 'cust_wf_1',
      material: 'metal',
      quantity: 1,
      shippingAddress: baseShipping,
      orderStatus: 'ORDER_CONFIRMED',
      paymentStatus: 'PAID',
      paymentMethod: 'razorpay',
      totalAmount: 2499,
    });

    const s1 = await adminService.updateOrderFulfillment('ord_seq_1', { orderStatus: 'CARD_PRODUCTION', expectedCurrentStatus: 'ORDER_CONFIRMED' }, admin1);
    expect(s1.orderStatus).toBe('CARD_PRODUCTION');

    const s2 = await adminService.updateOrderFulfillment('ord_seq_1', { orderStatus: 'CARD_READY', expectedCurrentStatus: 'CARD_PRODUCTION' }, admin1);
    expect(s2.orderStatus).toBe('CARD_READY');

    const s3 = await adminService.updateOrderFulfillment(
      'ord_seq_1',
      { orderStatus: 'DISPATCHED', expectedCurrentStatus: 'CARD_READY', courierName: 'BlueDart', trackingNumber: 'BD-1001' },
      admin1,
    );
    expect(s3.orderStatus).toBe('DISPATCHED');

    const s4 = await adminService.updateOrderFulfillment('ord_seq_1', { orderStatus: 'DELIVERED', expectedCurrentStatus: 'DISPATCHED' }, admin1);
    expect(s4.orderStatus).toBe('DELIVERED');
    expect(s4.paymentStatus).toBe('PAID'); // Payment remains independent

    // Terminal state: DELIVERED cannot transition anywhere
    await expect(
      adminService.updateOrderFulfillment('ord_seq_1', { orderStatus: 'DISPATCHED' }, admin1),
    ).rejects.toThrow(BadRequestException);

    // Status history recorded all 4 transitions
    const history = await db.select().from(schema.orderStatusHistory).where(eq(schema.orderStatusHistory.orderId, 'ord_seq_1'));
    expect(history).toHaveLength(4);
  });

  it('Test B & C: rejects every stage-skipping and backward transition', async () => {
    await db.insert(schema.orders).values([
      { id: 'ord_conf', orderNumber: 'ORD-SKIP-1', userId: 'cust_wf_1', material: 'pvc', quantity: 1, shippingAddress: baseShipping, orderStatus: 'ORDER_CONFIRMED', paymentStatus: 'PAID', paymentMethod: 'razorpay', totalAmount: 999 },
      { id: 'ord_prod', orderNumber: 'ORD-SKIP-2', userId: 'cust_wf_1', material: 'pvc', quantity: 1, shippingAddress: baseShipping, orderStatus: 'CARD_PRODUCTION', paymentStatus: 'PAID', paymentMethod: 'razorpay', totalAmount: 999 },
      { id: 'ord_ready', orderNumber: 'ORD-SKIP-3', userId: 'cust_wf_1', material: 'pvc', quantity: 1, shippingAddress: baseShipping, orderStatus: 'CARD_READY', paymentStatus: 'PAID', paymentMethod: 'razorpay', totalAmount: 999 },
      { id: 'ord_disp', orderNumber: 'ORD-SKIP-4', userId: 'cust_wf_1', material: 'pvc', quantity: 1, shippingAddress: baseShipping, orderStatus: 'DISPATCHED', paymentStatus: 'PAID', paymentMethod: 'razorpay', totalAmount: 999, courierName: 'DTDC', trackingNumber: 'DT-1' },
    ]);

    // Skips
    await expect(adminService.updateOrderFulfillment('ord_conf', { orderStatus: 'CARD_READY' }, admin1)).rejects.toThrow(BadRequestException);
    await expect(adminService.updateOrderFulfillment('ord_conf', { orderStatus: 'DISPATCHED', courierName: 'X', trackingNumber: '1' }, admin1)).rejects.toThrow(BadRequestException);
    await expect(adminService.updateOrderFulfillment('ord_conf', { orderStatus: 'DELIVERED' }, admin1)).rejects.toThrow(BadRequestException);
    await expect(adminService.updateOrderFulfillment('ord_prod', { orderStatus: 'DISPATCHED', courierName: 'X', trackingNumber: '1' }, admin1)).rejects.toThrow(BadRequestException);
    await expect(adminService.updateOrderFulfillment('ord_prod', { orderStatus: 'DELIVERED' }, admin1)).rejects.toThrow(BadRequestException);
    await expect(adminService.updateOrderFulfillment('ord_ready', { orderStatus: 'DELIVERED' }, admin1)).rejects.toThrow(BadRequestException);

    // Backwards
    await expect(adminService.updateOrderFulfillment('ord_prod', { orderStatus: 'ORDER_CONFIRMED' }, admin1)).rejects.toThrow(BadRequestException);
    await expect(adminService.updateOrderFulfillment('ord_ready', { orderStatus: 'CARD_PRODUCTION' }, admin1)).rejects.toThrow(BadRequestException);
    await expect(adminService.updateOrderFulfillment('ord_disp', { orderStatus: 'CARD_READY' }, admin1)).rejects.toThrow(BadRequestException);
  });

  it('Test D: enforces separate cancellation workflow (reason required, DELIVERED blocked, DISPATCHED requires return confirmation, revokes cards)', async () => {
    await db.insert(schema.orders).values([
      { id: 'ord_can_cod', orderNumber: 'ORD-CAN-1', userId: 'cust_wf_1', material: 'pvc', quantity: 1, shippingAddress: baseShipping, orderStatus: 'CARD_PRODUCTION', paymentStatus: 'COD_PENDING', paymentMethod: 'cod', totalAmount: 999 },
      { id: 'ord_can_disp', orderNumber: 'ORD-CAN-2', userId: 'cust_wf_1', material: 'pvc', quantity: 1, shippingAddress: baseShipping, orderStatus: 'DISPATCHED', paymentStatus: 'PAID', paymentMethod: 'razorpay', totalAmount: 999, courierName: 'BlueDart', trackingNumber: 'BD-2' },
    ]);

    await db.insert(schema.purchasedCards).values({
      id: 'pc_can_1',
      orderId: 'ord_can_cod',
      userId: 'cust_wf_1',
      material: 'pvc',
      status: 'UNASSIGNED',
      profileAssignmentStatus: 'AWAITING_PROFILE',
    });

    // Cannot pass CANCELLED to sequential endpoint
    await expect(
      adminService.updateOrderFulfillment('ord_can_cod', { orderStatus: 'CANCELLED' }, admin1),
    ).rejects.toThrow(BadRequestException);

    // Empty reason rejected
    await expect(
      adminService.cancelOrderByAdmin('ord_can_cod', { reason: '   ' }, admin1),
    ).rejects.toThrow(BadRequestException);

    // Cancel COD order cleanly
    const cancelled = await adminService.cancelOrderByAdmin(
      'ord_can_cod',
      { reason: 'Customer requested cancellation', expectedCurrentStatus: 'CARD_PRODUCTION' },
      admin1,
    );
    expect(cancelled.orderStatus).toBe('CANCELLED');
    expect(cancelled.paymentStatus).toBe('COD_PENDING');

    const [revokedCard] = await db.select().from(schema.purchasedCards).where(eq(schema.purchasedCards.id, 'pc_can_1'));
    expect(revokedCard.profileAssignmentStatus).toBe('REVOKED');

    const hist = await db.select().from(schema.orderStatusHistory).where(eq(schema.orderStatusHistory.orderId, 'ord_can_cod'));
    expect(hist[0].description).toContain('Cancelled from CARD_PRODUCTION');
    expect(hist[0].description).toContain('Customer requested cancellation');

    // DELIVERED order cannot be cancelled
    await expect(
      adminService.cancelOrderByAdmin('ord_seq_1', { reason: 'Too late' }, admin1),
    ).rejects.toThrow(BadRequestException);

    // DISPATCHED order requires confirmDispatchedReturn
    await expect(
      adminService.cancelOrderByAdmin('ord_can_disp', { reason: 'Customer refused' }, admin1),
    ).rejects.toThrow(BadRequestException);

    const cancelledDisp = await adminService.cancelOrderByAdmin(
      'ord_can_disp',
      { reason: 'Customer refused delivery', confirmDispatchedReturn: true },
      admin1,
    );
    expect(cancelledDisp.orderStatus).toBe('CANCELLED');
  });

  it('Test E: rejects stale expectedCurrentStatus and prevents concurrent double-advancement', async () => {
    await db.insert(schema.orders).values({
      id: 'ord_conc_1',
      orderNumber: 'ORD-CONC-1',
      userId: 'cust_wf_1',
      material: 'pvc',
      quantity: 1,
      shippingAddress: baseShipping,
      orderStatus: 'ORDER_CONFIRMED',
      paymentStatus: 'PAID',
      paymentMethod: 'razorpay',
      totalAmount: 999,
    });

    // Stale status rejected
    await expect(
      adminService.updateOrderFulfillment('ord_conc_1', { orderStatus: 'CARD_PRODUCTION', expectedCurrentStatus: 'ORDER_PLACED' }, admin1),
    ).rejects.toThrow(ConflictException);

    // Two admins simultaneously try to advance from ORDER_CONFIRMED -> CARD_PRODUCTION
    const results = await Promise.allSettled([
      adminService.updateOrderFulfillment('ord_conc_1', { orderStatus: 'CARD_PRODUCTION', expectedCurrentStatus: 'ORDER_CONFIRMED' }, admin1),
      adminService.updateOrderFulfillment('ord_conc_1', { orderStatus: 'CARD_PRODUCTION', expectedCurrentStatus: 'ORDER_CONFIRMED' }, admin2),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
  });
});
