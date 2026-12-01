import { describe, it, expect, beforeAll } from 'vitest';
import * as crypto from 'crypto';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import * as schema from '../database/schema';
import {
  CouponsService,
  calculateDiscountedOrderPricing,
} from '../modules/coupons/coupons.service';
import { OrdersService } from '../modules/orders/orders.service';
import { RazorpayWebhookController } from '../modules/orders/razorpay-webhook.controller';
import type { ActorContext } from '../common/types';

describe('Coupon Management & Atomic Single-Use Redemption System', () => {
  let db: any;
  let couponsService: CouponsService;
  let ordersService: OrdersService;
  let webhookController: RazorpayWebhookController;

  const adminActor: ActorContext = {
    userId: 'usr_admin_cpn',
    role: 'super_admin',
    orgId: 'org_1',
    isAdmin: true,
  };

  const customerA: ActorContext = {
    userId: 'usr_cust_a',
    role: 'user',
    orgId: 'org_1',
    isAdmin: false,
  };

  const customerB: ActorContext = {
    userId: 'usr_cust_b',
    role: 'user',
    orgId: 'org_1',
    isAdmin: false,
  };

  const webhookSecret = 'test_webhook_secret_coupons';

  beforeAll(async () => {
    process.env.RAZORPAY_KEY_ID = 'rzp_test_U6Ird1pko7CihV';
    process.env.RAZORPAY_KEY_SECRET = 'PIpEflE6704QJSaibw6ycPB1';
    process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;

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

    couponsService = new CouponsService(dbServiceStub);
    ordersService = new OrdersService(dbServiceStub, couponsService);
    webhookController = new RazorpayWebhookController(dbServiceStub, ordersService);

    await db.insert(schema.users).values([
      {
        id: adminActor.userId,
        name: 'Super Admin',
        email: 'admin@taptch.test',
        systemRole: 'super_admin',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: customerA.userId,
        name: 'Customer A',
        email: 'a@taptch.test',
        systemRole: 'user',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: customerB.userId,
        name: 'Customer B',
        email: 'b@taptch.test',
        systemRole: 'user',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
  }, 60000);

  function futureIso(hours = 24) {
    return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  }

  function pastIso(hours = 2) {
    return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  }

  function signWebhook(body: any) {
    const raw = JSON.stringify(body);
    return crypto.createHmac('sha256', webhookSecret).update(raw).digest('hex');
  }

  it('normalizes code to uppercase, creates percentage coupon, and rejects duplicate codes', async () => {
    const created = await couponsService.createCoupon(adminActor, {
      code: '  taptch20  ',
      description: '20% off launch promo',
      discountType: 'PERCENTAGE',
      discountValue: 20,
      usageType: 'MULTIPLE_USE',
      usageLimit: 5,
      expiresAt: futureIso(48),
      isActive: true,
    });

    expect(created.code).toBe('TAPTCH20');
    expect(created.effectiveStatus).toBe('ACTIVE');

    await expect(
      couponsService.createCoupon(adminActor, {
        code: 'TAPTCH20',
        discountType: 'PERCENTAGE',
        discountValue: 10,
        usageType: 'MULTIPLE_USE',
        expiresAt: futureIso(48),
      }),
    ).rejects.toThrow(/already exists/i);
  });

  it('rejects invalid percentage (>100 or <=0) and past expiry date on creation', async () => {
    await expect(
      couponsService.createCoupon(adminActor, {
        code: 'BADPCT',
        discountType: 'PERCENTAGE',
        discountValue: 105,
        usageType: 'MULTIPLE_USE',
        expiresAt: futureIso(24),
      }),
    ).rejects.toThrow(/between 1 and 100/i);

    await expect(
      couponsService.createCoupon(adminActor, {
        code: 'PASTEXP',
        discountType: 'PERCENTAGE',
        discountValue: 15,
        usageType: 'MULTIPLE_USE',
        expiresAt: pastIso(1),
      }),
    ).rejects.toThrow(/in the future/i);
  });

  it('validates active coupon and computes exact discount, GST, shipping, and total', async () => {
    const res = await couponsService.validateCouponForSubtotal('taptch20', 1499);
    expect(res.valid).toBe(true);
    expect(res.message).toBe('Coupon successfully applied.');
    expect(res.pricing.discountAmount).toBe(300); // 20% of 1499 rounded
    expect(res.pricing.discountedSubtotal).toBe(1199);
    expect(res.pricing.taxAmount).toBe(Math.round(1199 * 0.18));
    expect(res.pricing.shippingCost).toBe(99);
    expect(res.pricing.totalAmount).toBe(1199 + 99 + Math.round(1199 * 0.18));
  });

  it('enforces exact error messages for invalid, expired, disabled, minOrder, and usageLimit', async () => {
    await expect(couponsService.validateCouponForSubtotal('NOPE999', 1499)).rejects.toThrow(
      'Invalid coupon code.',
    );

    const expId = `cpn_exp_${Date.now()}`;
    await db.insert(schema.coupons).values({
      id: expId,
      code: 'EXPIRED20',
      discountType: 'PERCENTAGE',
      discountValue: 20,
      usageType: 'MULTIPLE_USE',
      usedCount: 0,
      expiresAt: new Date(pastIso(3)),
      isActive: true,
    });
    await expect(couponsService.validateCouponForSubtotal('EXPIRED20', 1499)).rejects.toThrow(
      'Coupon has expired.',
    );

    await couponsService.createCoupon(adminActor, {
      code: 'DISABLED10',
      discountValue: 10,
      usageType: 'MULTIPLE_USE',
      expiresAt: futureIso(24),
      isActive: false,
    });
    await expect(couponsService.validateCouponForSubtotal('DISABLED10', 1499)).rejects.toThrow(
      'Coupon is currently disabled.',
    );

    await couponsService.createCoupon(adminActor, {
      code: 'MIN3000',
      discountValue: 25,
      minOrderAmount: 3000,
      usageType: 'MULTIPLE_USE',
      expiresAt: futureIso(24),
      isActive: true,
    });
    await expect(couponsService.validateCouponForSubtotal('MIN3000', 1499)).rejects.toThrow(
      'Minimum order amount not reached.',
    );

    const limited = await couponsService.createCoupon(adminActor, {
      code: 'LIMIT1',
      discountValue: 15,
      usageType: 'MULTIPLE_USE',
      usageLimit: 1,
      expiresAt: futureIso(24),
      isActive: true,
    });
    await db
      .update(schema.coupons)
      .set({ usedCount: 1 })
      .where(eq(schema.coupons.id, limited.id));
    await expect(couponsService.validateCouponForSubtotal('LIMIT1', 1499)).rejects.toThrow(
      'Coupon is no longer available.',
    );
  });

  it('does NOT consume single-use coupon on validation or failed payment, only on confirmed payment + idempotent webhooks', async () => {
    const vip = await couponsService.createCoupon(adminActor, {
      code: 'VIPONE50',
      discountValue: 50,
      usageType: 'SINGLE_USE',
      expiresAt: futureIso(24),
      isActive: true,
    });

    // 1. Validate multiple times: still active, usedCount = 0
    await couponsService.validateCouponForSubtotal('VIPONE50', 1499);
    const [afterValidate] = await db
      .select()
      .from(schema.coupons)
      .where(eq(schema.coupons.id, vip.id));
    expect(afterValidate.usedCount).toBe(0);
    expect(afterValidate.isActive).toBe(true);

    // 2. Create pending Razorpay order (without calling live Razorpay by inserting pending order directly)
    const pricing = calculateDiscountedOrderPricing(1499, vip);
    const orderId = crypto.randomUUID();
    const rzpOrderId = `order_test_${Date.now()}`;
    await db.insert(schema.orders).values({
      id: orderId,
      orderNumber: `TAP-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: customerA.userId,
      material: 'pvc',
      quantity: 1,
      shippingAddress: {
        recipientName: 'Customer A',
        phone: '+919999999999',
        street: 'MG Road',
        city: 'Bengaluru',
        state: 'KA',
        postalCode: '560001',
        country: 'India',
      },
      orderStatus: 'PAYMENT_PENDING',
      paymentStatus: 'PENDING',
      paymentMethod: 'razorpay',
      subtotal: pricing.subtotal,
      discountAmount: pricing.discountAmount,
      couponId: vip.id,
      couponCode: vip.code,
      originalTotalAmount: pricing.originalTotalAmount,
      shippingCost: pricing.shippingCost,
      taxAmount: pricing.taxAmount,
      totalAmount: pricing.totalAmount,
      currency: 'INR',
    });
    await db.insert(schema.payments).values({
      id: crypto.randomUUID(),
      orderId,
      userId: customerA.userId,
      paymentMethod: 'razorpay',
      amount: pricing.totalAmount,
      currency: 'INR',
      status: 'PENDING',
      gatewayOrderId: rzpOrderId,
    });

    // 3. Payment failed webhook -> coupon MUST remain unused!
    const failPayload = {
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: 'pay_fail_1',
            order_id: rzpOrderId,
            error_description: 'Cancelled by user',
          },
        },
      },
    };
    await webhookController.handleWebhook(
      { rawBody: JSON.stringify(failPayload), body: failPayload },
      signWebhook(failPayload),
      'evt_fail_1',
    );
    const [afterFail] = await db
      .select()
      .from(schema.coupons)
      .where(eq(schema.coupons.id, vip.id));
    expect(afterFail.usedCount).toBe(0);
    expect(afterFail.isActive).toBe(true);

    // 4. Payment captured webhook -> atomically redeems coupon & deactivates single-use coupon
    const capturePayload = {
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_ok_1',
            order_id: rzpOrderId,
          },
        },
      },
    };
    const capRes = (await webhookController.handleWebhook(
      { rawBody: JSON.stringify(capturePayload), body: capturePayload },
      signWebhook(capturePayload),
      'evt_ok_1',
    )) as any;
    expect(capRes.status).toBe('PAID');

    const [afterCapture] = await db
      .select()
      .from(schema.coupons)
      .where(eq(schema.coupons.id, vip.id));
    expect(afterCapture.usedCount).toBe(1);
    expect(afterCapture.isActive).toBe(false);

    // 5. Duplicate webhook is idempotent
    const dupRes = await webhookController.handleWebhook(
      { rawBody: JSON.stringify(capturePayload), body: capturePayload },
      signWebhook(capturePayload),
      'evt_ok_2',
    );
    expect(dupRes.duplicate).toBe(true);

    // 6. Second attempt to validate redeemed single-use coupon returns exact error
    await expect(couponsService.validateCouponForSubtotal('VIPONE50', 1499)).rejects.toThrow(
      'Coupon is already used.',
    );

    // 7. Admin cannot re-enable or delete an exhausted single-use coupon
    await expect(
      couponsService.updateCoupon(adminActor, vip.id, { isActive: true }),
    ).rejects.toThrow(/cannot be re-enabled/i);
    await expect(couponsService.deleteCoupon(adminActor, vip.id)).rejects.toThrow(
      /already been redeemed/i,
    );

    // 8. Redemption history contains audit data without PII
    const history = await couponsService.getCouponRedemptions(vip.id);
    expect(history.redemptions).toHaveLength(1);
    expect(history.redemptions[0].discountAmount).toBe(pricing.discountAmount);
    expect((history.redemptions[0] as any).email).toBeUndefined();
  });

  it('prevents concurrent double-redemption of a single-use coupon', async () => {
    const raceCoupon = await couponsService.createCoupon(adminActor, {
      code: 'RACEONE30',
      discountValue: 30,
      usageType: 'SINGLE_USE',
      expiresAt: futureIso(24),
      isActive: true,
    });

    const ord1Id = crypto.randomUUID();
    const ord2Id = crypto.randomUUID();
    await db.insert(schema.orders).values([
      {
        id: ord1Id,
        orderNumber: `TAP-2026-R1`,
        userId: customerA.userId,
        material: 'pvc',
        quantity: 1,
        shippingAddress: {
          recipientName: 'A',
          phone: '+919999999999',
          street: 'S',
          city: 'C',
          state: 'ST',
          postalCode: '560001',
          country: 'India',
        },
        subtotal: 1499,
        discountAmount: 450,
        couponId: raceCoupon.id,
        couponCode: raceCoupon.code,
        originalTotalAmount: 1868,
        shippingCost: 99,
        taxAmount: 189,
        totalAmount: 1337,
        currency: 'INR',
      },
      {
        id: ord2Id,
        orderNumber: `TAP-2026-R2`,
        userId: customerB.userId,
        material: 'pvc',
        quantity: 1,
        shippingAddress: {
          recipientName: 'B',
          phone: '+918888888888',
          street: 'S',
          city: 'C',
          state: 'ST',
          postalCode: '560001',
          country: 'India',
        },
        subtotal: 1499,
        discountAmount: 450,
        couponId: raceCoupon.id,
        couponCode: raceCoupon.code,
        originalTotalAmount: 1868,
        shippingCost: 99,
        taxAmount: 189,
        totalAmount: 1337,
        currency: 'INR',
      },
    ]);

    const results = await Promise.allSettled([
      db.transaction((tx: any) =>
        couponsService.redeemCouponForOrder(tx, {
          id: ord1Id,
          userId: customerA.userId,
          couponId: raceCoupon.id,
          couponCode: raceCoupon.code,
          discountAmount: 450,
          totalAmount: 1337,
          originalTotalAmount: 1868,
        }),
      ),
      db.transaction((tx: any) =>
        couponsService.redeemCouponForOrder(tx, {
          id: ord2Id,
          userId: customerB.userId,
          couponId: raceCoupon.id,
          couponCode: raceCoupon.code,
          discountAmount: 450,
          totalAmount: 1337,
          originalTotalAmount: 1868,
        }),
      ),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
  });
});
