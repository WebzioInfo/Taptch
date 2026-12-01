import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { BadRequestException } from '@nestjs/common';
import * as schema from '../database/schema';
import {
  ShippingService,
  calculateShippingCost,
  DEFAULT_SHIPPING_SETTINGS,
} from '../modules/shipping/shipping.service';
import {
  CouponsService,
  calculateDiscountedOrderPricing,
} from '../modules/coupons/coupons.service';
import { OrdersService } from '../modules/orders/orders.service';
import { assertValidInrPaise } from '../modules/orders/razorpay.client';
import type { ActorContext } from '../common/types';

describe('Shipping Settings & Order Pricing Integration', () => {
  let db: any;
  let shippingService: ShippingService;
  let couponsService: CouponsService;
  let ordersService: OrdersService;

  const adminActor: ActorContext = {
    userId: 'usr_ship_admin',
    role: 'super_admin',
    orgId: 'org_1',
    isAdmin: true,
  };

  const customerActor: ActorContext = {
    userId: 'usr_ship_cust',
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

    shippingService = new ShippingService(dbServiceStub);
    couponsService = new CouponsService(dbServiceStub, shippingService);
    ordersService = new OrdersService(dbServiceStub, couponsService, shippingService);

    await db.insert(schema.users).values([
      {
        id: adminActor.userId,
        name: 'Shipping Admin',
        email: 'shipadmin@taptch.test',
        systemRole: 'super_admin',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: customerActor.userId,
        name: 'Shipping Customer',
        email: 'shipcust@taptch.test',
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

  it('initializes with default FREE shipping (₹0) for all orders', async () => {
    const settings = await shippingService.getSettings();
    expect(settings.shippingEnabled).toBe(true);
    expect(settings.freeShippingEnabled).toBe(true);
    expect(settings.defaultShippingCharge).toBe(0);
    expect(settings.freeShippingThreshold).toBe(0);
    expect(calculateShippingCost(499, settings)).toBe(0);
    expect(calculateShippingCost(1499, settings)).toBe(0);
    expect(calculateShippingCost(4999, settings)).toBe(0);
  });

  it('supports flat-rate, threshold-based, min/max shipping caps, and order bounds', () => {
    // Flat-rate ₹30
    const flat = {
      ...DEFAULT_SHIPPING_SETTINGS,
      freeShippingEnabled: false,
      defaultShippingCharge: 30,
    };
    expect(calculateShippingCost(500, flat)).toBe(30);
    expect(calculateShippingCost(5000, flat)).toBe(30);

    // Threshold: < 999 => ₹50, >= 999 => FREE
    const threshold = {
      ...DEFAULT_SHIPPING_SETTINGS,
      freeShippingEnabled: true,
      freeShippingThreshold: 999,
      defaultShippingCharge: 50,
    };
    expect(calculateShippingCost(998, threshold)).toBe(50);
    expect(calculateShippingCost(999, threshold)).toBe(0);

    // Min/max shipping bounds
    const capped = {
      ...DEFAULT_SHIPPING_SETTINGS,
      freeShippingEnabled: false,
      defaultShippingCharge: 120,
      minShippingCharge: 20,
      maxShippingCharge: 80,
    };
    expect(calculateShippingCost(500, capped)).toBe(80);

    // Min/max order restrictions
    const bounded = {
      ...DEFAULT_SHIPPING_SETTINGS,
      minOrderAmount: 500,
      maxOrderAmount: 5000,
    };
    expect(() =>
      calculateShippingCost(400, bounded, { enforceOrderBounds: true }),
    ).toThrow(BadRequestException);
    expect(() =>
      calculateShippingCost(6000, bounded, { enforceOrderBounds: true }),
    ).toThrow(BadRequestException);
  });

  it('rejects negative values and min/max conflicts on settings update', async () => {
    await expect(
      shippingService.updateSettings(adminActor, {
        shippingEnabled: true,
        defaultShippingCharge: -10,
        freeShippingEnabled: true,
        freeShippingThreshold: 0,
        minOrderAmount: null,
        maxOrderAmount: null,
        minShippingCharge: 0,
        maxShippingCharge: 0,
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      shippingService.updateSettings(adminActor, {
        shippingEnabled: true,
        defaultShippingCharge: 50,
        freeShippingEnabled: false,
        freeShippingThreshold: 0,
        minOrderAmount: 2000,
        maxOrderAmount: 1000,
        minShippingCharge: 0,
        maxShippingCharge: 0,
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      shippingService.updateSettings(adminActor, {
        shippingEnabled: true,
        defaultShippingCharge: 50,
        freeShippingEnabled: false,
        freeShippingThreshold: 0,
        minOrderAmount: null,
        maxOrderAmount: null,
        minShippingCharge: 100,
        maxShippingCharge: 50,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('computes coupon + 18% GST + ₹0 shipping + Razorpay paise consistently, and preserves existing orders when settings change', async () => {
    await shippingService.resetToDefaults(adminActor);

    const coupon = await couponsService.createCoupon(adminActor, {
      code: 'FREESHIP20',
      discountType: 'PERCENTAGE',
      discountValue: 20,
      usageType: 'MULTIPLE_USE',
      expiresAt: new Date(Date.now() + 86400_000).toISOString(),
      isActive: true,
    });

    const pricing = calculateDiscountedOrderPricing(1499, coupon, await shippingService.getSettings());
    expect(pricing.shippingCost).toBe(0);
    expect(pricing.discountAmount).toBe(300);
    expect(pricing.discountedSubtotal).toBe(1199);
    expect(pricing.taxAmount).toBe(Math.round(1199 * 0.18));
    expect(pricing.totalAmount).toBe(1199 + Math.round(1199 * 0.18));
    expect(assertValidInrPaise(pricing.totalAmount)).toBe(pricing.totalAmount * 100);

    // Create COD order under ₹0 shipping
    const codOrder = await ordersService.createOrder(customerActor, {
      productId: 'prod_pvc_black',
      quantity: 1,
      cardMaterial: 'pvc',
      paymentMethod: 'cod',
      couponCode: 'FREESHIP20',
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
    expect(codOrder.shippingCost).toBe(0);
    expect(codOrder.totalAmount).toBe(pricing.totalAmount);

    // Admin changes shipping to flat ₹50
    await shippingService.updateSettings(adminActor, {
      shippingEnabled: true,
      defaultShippingCharge: 50,
      freeShippingEnabled: false,
      freeShippingThreshold: 0,
      minOrderAmount: null,
      maxOrderAmount: null,
      minShippingCharge: 0,
      maxShippingCharge: 0,
    });

    // Historical order MUST retain ₹0 shipping
    const [storedOldOrder] = await db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, codOrder.id));
    expect(storedOldOrder.shippingCost).toBe(0);

    // New COD order gets ₹50 shipping
    const newOrder = await ordersService.createOrder(customerActor, {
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
    expect(newOrder.shippingCost).toBe(50);

    // Reset back to defaults (₹0) and verify 100% zero-payable coupon order
    await shippingService.resetToDefaults(adminActor);
    await couponsService.createCoupon(adminActor, {
      code: 'FREE100',
      discountType: 'PERCENTAGE',
      discountValue: 100,
      usageType: 'SINGLE_USE',
      expiresAt: new Date(Date.now() + 86400_000).toISOString(),
      isActive: true,
    });
    const zeroOrder = await ordersService.createOrder(customerActor, {
      productId: 'prod_pvc_black',
      quantity: 1,
      cardMaterial: 'pvc',
      paymentMethod: 'razorpay',
      couponCode: 'FREE100',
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
    expect(zeroOrder.shippingCost).toBe(0);
    expect(zeroOrder.totalAmount).toBe(0);
    expect(zeroOrder.paymentStatus).toBe('PAID');
  });
});
