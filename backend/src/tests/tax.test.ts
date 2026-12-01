import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { BadRequestException } from '@nestjs/common';
import * as schema from '../database/schema';
import {
  TaxService,
  calculateTaxBreakdown,
  DEFAULT_TAX_SETTINGS,
} from '../modules/tax/tax.service';
import {
  ShippingService,
  DEFAULT_SHIPPING_SETTINGS,
} from '../modules/shipping/shipping.service';
import {
  CouponsService,
  calculateDiscountedOrderPricing,
} from '../modules/coupons/coupons.service';
import { OrdersService } from '../modules/orders/orders.service';
import { assertValidInrPaise } from '../modules/orders/razorpay.client';
import type { ActorContext } from '../common/types';

describe('Tax & GST Settings and Order Pricing Integration', () => {
  let db: any;
  let taxService: TaxService;
  let shippingService: ShippingService;
  let couponsService: CouponsService;
  let ordersService: OrdersService;

  const adminActor: ActorContext = {
    userId: 'usr_tax_admin',
    role: 'super_admin',
    orgId: 'org_1',
    isAdmin: true,
  };

  const customerActor: ActorContext = {
    userId: 'usr_tax_cust',
    role: 'user',
    orgId: 'org_1',
    isAdmin: false,
  };

  beforeAll(async () => {
    const pglite = new PGlite();
    db = drizzle(pglite, { schema });

    const migrationsDir = path.resolve(__dirname, '../database/migrations');
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      await pglite.exec(migrationSql);
    }

    const dbServiceStub: any = {
      db,
      withActor: async (_actor: ActorContext, fn: (tx: any) => Promise<any>) =>
        db.transaction(async (tx: any) => fn(tx)),
    };

    taxService = new TaxService(dbServiceStub);
    shippingService = new ShippingService(dbServiceStub);
    couponsService = new CouponsService(dbServiceStub, shippingService, taxService);
    ordersService = new OrdersService(dbServiceStub, couponsService, shippingService, taxService);

    await db.insert(schema.users).values([
      {
        id: adminActor.userId,
        name: 'Tax Admin',
        email: 'taxadmin@taptch.test',
        systemRole: 'super_admin',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: customerActor.userId,
        name: 'Tax Customer',
        email: 'taxcust@taptch.test',
        systemRole: 'user',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    await db.insert(schema.cardProducts).values({
      id: 'prod_pvc_black',
      name: 'PVC NFC Card — Black',
      slug: 'pvc-nfc-card-black',
      description: 'PVC card',
      material: 'pvc',
      basePrice: 1499,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }, 60000);

  it('initializes with GST disabled (0%, exclusive) by default', async () => {
    const settings = await taxService.getSettings();
    expect(settings.gstEnabled).toBe(false);
    expect(settings.gstRate).toBe(0);
    expect(settings.taxMethod).toBe('exclusive');
    expect(settings.taxLabel).toBe('GST');

    const tax = calculateTaxBreakdown(1499, settings);
    expect(tax.taxAmount).toBe(0);
    expect(tax.addedToTotal).toBe(0);
  });

  it('calculates GST exclusive and inclusive modes accurately without double taxation', () => {
    const exclusive = calculateTaxBreakdown(1000, {
      ...DEFAULT_TAX_SETTINGS,
      gstEnabled: true,
      gstRate: 18,
      taxMethod: 'exclusive',
    });
    expect(exclusive.taxAmount).toBe(180);
    expect(exclusive.addedToTotal).toBe(180);

    const inclusive = calculateTaxBreakdown(1180, {
      ...DEFAULT_TAX_SETTINGS,
      gstEnabled: true,
      gstRate: 18,
      taxMethod: 'inclusive',
    });
    expect(inclusive.taxAmount).toBe(180);
    expect(inclusive.addedToTotal).toBe(0);
  });

  it('combines coupon + shipping + GST consistently and converts to Razorpay paise', async () => {
    const coupon = { discountType: 'PERCENTAGE', discountValue: 20 };
    const shipping = { ...DEFAULT_SHIPPING_SETTINGS, freeShippingEnabled: false, defaultShippingCharge: 50 };
    const tax = { ...DEFAULT_TAX_SETTINGS, gstEnabled: true, gstRate: 18, taxMethod: 'exclusive' as const };

    const pricing = calculateDiscountedOrderPricing(1000, coupon, shipping, undefined, tax);
    expect(pricing.discountAmount).toBe(200);
    expect(pricing.discountedSubtotal).toBe(800);
    expect(pricing.shippingCost).toBe(50);
    expect(pricing.taxAmount).toBe(144); // 18% of 800
    expect(pricing.totalAmount).toBe(800 + 50 + 144);
    expect(assertValidInrPaise(pricing.totalAmount)).toBe(99400);
  });

  it('rejects invalid GST percentages and preserves historical orders when settings change', async () => {
    await expect(
      taxService.updateSettings(adminActor, {
        gstEnabled: true,
        gstRate: -5,
        taxMethod: 'exclusive',
        taxLabel: 'GST',
      }),
    ).rejects.toThrow(BadRequestException);

    // 1. Place order with GST disabled (0%)
    await taxService.resetToDefaults(adminActor);
    const orderBefore = await ordersService.createOrder(customerActor, {
      productId: 'prod_pvc_black',
      quantity: 1,
      cardMaterial: 'pvc',
      paymentMethod: 'cod',
      shippingAddress: {
        fullName: 'Test User',
        phone: '+919999999999',
        addressLine1: '123 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        country: 'India',
      },
    });
    expect(orderBefore.taxAmount).toBe(0);
    expect(orderBefore.totalAmount).toBe(1499);

    // 2. Admin enables 18% GST exclusive
    await taxService.updateSettings(adminActor, {
      gstEnabled: true,
      gstRate: 18,
      taxMethod: 'exclusive',
      taxLabel: 'GST',
    });

    // 3. Historical order retains 0% GST and 1499 total
    const [storedOld] = await db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderBefore.id));
    expect(storedOld.taxAmount).toBe(0);
    expect(storedOld.totalAmount).toBe(1499);

    // 4. New order gets 18% GST (270)
    const orderAfter = await ordersService.createOrder(customerActor, {
      productId: 'prod_pvc_black',
      quantity: 1,
      cardMaterial: 'pvc',
      paymentMethod: 'cod',
      shippingAddress: {
        fullName: 'Test User',
        phone: '+919999999999',
        addressLine1: '123 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        country: 'India',
      },
    });
    expect(orderAfter.taxAmount).toBe(270);
    expect(orderAfter.taxRate).toBe(18);
    expect(orderAfter.taxMethod).toBe('exclusive');
    expect(orderAfter.totalAmount).toBe(1499 + 270);

    await taxService.resetToDefaults(adminActor);
  });
});
