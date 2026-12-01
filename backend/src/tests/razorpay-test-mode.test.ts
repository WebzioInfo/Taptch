import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as crypto from 'crypto';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { eq } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';
import { BadRequestException, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import * as schema from '../database/schema';
import {
  assertValidInrPaise,
  createRazorpayClient,
  getRazorpayConfig,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from '../modules/orders/razorpay.client';
import { RazorpayWebhookController } from '../modules/orders/razorpay-webhook.controller';

describe('Razorpay TEST MODE Integration & Webhook Security', () => {
  let db: any;
  let webhookController: RazorpayWebhookController;
  const origEnv = { ...process.env };

  beforeAll(async () => {
    process.env.RAZORPAY_KEY_ID = 'rzp_test_U6Ird1pko7CihV';
    process.env.RAZORPAY_KEY_SECRET = 'PIpEflE6704QJSaibw6ycPB1';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'RUBolCVz8CZ3JXk0quu2usZ7-MjR7gZHODER3WPeDic6tCCg';

    const pglite = new PGlite();
    db = drizzle(pglite, { schema });

    const migrationsDir = path.resolve(__dirname, '../database/migrations');
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      await pglite.exec(migrationSql);
    }

    webhookController = new RazorpayWebhookController({ db } as any);

    await db.insert(schema.users).values({
      id: 'usr_rzp_1',
      name: 'Razorpay Tester',
      email: 'rzp@taptch.test',
      systemRole: 'user',
      status: 'active',
    });

    await db.insert(schema.orders).values({
      id: 'ord_rzp_1',
      orderNumber: 'ORD-RZP-001',
      userId: 'usr_rzp_1',
      material: 'metal',
      quantity: 1,
      shippingAddress: {
        recipientName: 'Razorpay Tester',
        phone: '+91 98765 43210',
        street: '10 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        country: 'India',
      },
      orderStatus: 'PAYMENT_PENDING',
      paymentStatus: 'PENDING',
      paymentMethod: 'razorpay',
      totalAmount: 2499,
    });

    await db.insert(schema.payments).values({
      id: 'pay_rzp_1',
      orderId: 'ord_rzp_1',
      userId: 'usr_rzp_1',
      paymentMethod: 'razorpay',
      amount: 2499,
      currency: 'INR',
      status: 'PENDING',
      gatewayOrderId: 'order_TestRzp001',
    });
  }, 60000);

  afterAll(() => {
    process.env = origEnv;
  });

    it('enforces TEST and LIVE mode separation without silent fallback', () => {
      process.env.RAZORPAY_MODE = 'test';
      const cfg = getRazorpayConfig();
      expect(cfg.mode).toBe('test');
      expect(cfg.keyId.startsWith('rzp_test_')).toBe(true);
      expect(assertValidInrPaise(2499)).toBe(249900);

      const client = createRazorpayClient();
      expect(client).toBeTruthy();
      expect(typeof client.orders?.create).toBe('function');
      expect(typeof client.payments?.fetch).toBe('function');

      const prevKey = process.env.RAZORPAY_KEY_ID;
      process.env.RAZORPAY_KEY_ID = 'rzp_live_forbidden';
      expect(() => getRazorpayConfig()).toThrow(InternalServerErrorException);

      process.env.RAZORPAY_MODE = 'live';
      process.env.RAZORPAY_KEY_ID = prevKey; // rzp_test_... must fail in live mode
      expect(() => getRazorpayConfig()).toThrow(InternalServerErrorException);

      process.env.RAZORPAY_KEY_ID = 'rzp_live_ValidLiveKey123';
      expect(getRazorpayConfig().mode).toBe('live');

      // Missing credentials must fail safely
      delete process.env.RAZORPAY_KEY_ID;
      expect(() => getRazorpayConfig()).toThrow(InternalServerErrorException);
      process.env.RAZORPAY_KEY_ID = 'rzp_live_ValidLiveKey123';

      const prevSecret = process.env.RAZORPAY_KEY_SECRET;
      delete process.env.RAZORPAY_KEY_SECRET;
      expect(() => getRazorpayConfig()).toThrow(InternalServerErrorException);
      process.env.RAZORPAY_KEY_SECRET = prevSecret;

      // Missing webhook secret in LIVE mode must fail safely
      const prevWhSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
      delete process.env.RAZORPAY_WEBHOOK_SECRET;
      expect(() => getRazorpayConfig()).toThrow(InternalServerErrorException);
      process.env.RAZORPAY_WEBHOOK_SECRET = prevWhSecret;

      // Invalid RAZORPAY_MODE must fail safely
      process.env.RAZORPAY_MODE = 'staging';
      expect(() => getRazorpayConfig()).toThrow(InternalServerErrorException);

      process.env.RAZORPAY_MODE = 'test';
      process.env.RAZORPAY_KEY_ID = prevKey;
    });

    it('verifies HMAC-SHA256 checkout signature using stored order ID', () => {
      const sig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
        .update('order_TestRzp001|pay_TestRzp999')
        .digest('hex');

      expect(
        verifyRazorpayCheckoutSignature('order_TestRzp001', 'pay_TestRzp999', sig, process.env.RAZORPAY_KEY_SECRET!),
      ).toBe(true);
      expect(
        verifyRazorpayCheckoutSignature('order_TestRzp001', 'pay_TestRzp999', 'bad_sig', process.env.RAZORPAY_KEY_SECRET!),
      ).toBe(false);
    });

    it('rejects invalid webhook signature and processes payment.captured + duplicate order.paid idempotently', async () => {
      const payload = {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_WhTest123',
              order_id: 'order_TestRzp001',
              status: 'captured',
              amount: 249900,
            },
          },
        },
      };
      const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');

      await expect(
        webhookController.handleWebhook({ rawBody, body: payload }, 'invalid_signature', 'evt_1'),
      ).rejects.toThrow(UnauthorizedException);

      const validSig = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
        .update(rawBody)
        .digest('hex');
      expect(verifyRazorpayWebhookSignature(rawBody, validSig, process.env.RAZORPAY_WEBHOOK_SECRET!)).toBe(true);

      const res1 = await webhookController.handleWebhook({ rawBody, body: payload }, validSig, 'evt_1');
      expect(res1).toMatchObject({ received: true, orderId: 'ord_rzp_1', status: 'PAID' });

      // Duplicate delivery with same eventId
      const dup1 = await webhookController.handleWebhook({ rawBody, body: payload }, validSig, 'evt_1');
      expect(dup1).toMatchObject({ received: true, duplicate: true });

      // order.paid for the same transaction does not double-process
      const orderPaidPayload = {
        event: 'order.paid',
        payload: {
          order: { entity: { id: 'order_TestRzp001' } },
          payment: { entity: { id: 'pay_WhTest123', order_id: 'order_TestRzp001' } },
        },
      };
      const rawOrderPaid = Buffer.from(JSON.stringify(orderPaidPayload), 'utf8');
      const sigOrderPaid = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
        .update(rawOrderPaid)
        .digest('hex');
      const dup2 = await webhookController.handleWebhook(
        { rawBody: rawOrderPaid, body: orderPaidPayload },
        sigOrderPaid,
        'evt_2',
      );
      expect(dup2).toMatchObject({ received: true, duplicate: true });

      const [updatedOrder] = await db.select().from(schema.orders).where(eq(schema.orders.id, 'ord_rzp_1'));
      expect(updatedOrder.paymentStatus).toBe('PAID');
      expect(updatedOrder.orderStatus).toBe('ORDER_CONFIRMED');
    });

    it('rejects amount mismatch, currency mismatch, and handles payment.failed + refund.processed', async () => {
      const orderId2 = 'ord_rzp_2';
      const rzpOrderId2 = 'order_TestRzp002';
      await db.insert(schema.orders).values({
        id: orderId2,
        orderNumber: 'TAP-2026-9002',
        userId: 'usr_rzp_1',
        material: 'pvc',
        quantity: 1,
        shippingAddress: {
          recipientName: 'R',
          phone: '+919999999999',
          street: 'S',
          city: 'C',
          state: 'ST',
          postalCode: '560001',
          country: 'India',
        },
        orderStatus: 'PAYMENT_PENDING',
        paymentStatus: 'PENDING',
        paymentMethod: 'razorpay',
        subtotal: 1499,
        shippingCost: 99,
        taxAmount: 270,
        totalAmount: 1868,
        currency: 'INR',
      });
      await db.insert(schema.payments).values({
        id: 'pay_rzp_2',
        orderId: orderId2,
        userId: 'usr_rzp_1',
        paymentMethod: 'razorpay',
        amount: 1868,
        currency: 'INR',
        status: 'PENDING',
        gatewayOrderId: rzpOrderId2,
      });

      // 1. Amount mismatch
      const badAmount = {
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_bad_amt', order_id: rzpOrderId2, amount: 100, currency: 'INR' } } },
      };
      const rawBadAmt = Buffer.from(JSON.stringify(badAmount), 'utf8');
      const sigBadAmt = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!).update(rawBadAmt).digest('hex');
      await expect(
        webhookController.handleWebhook({ rawBody: rawBadAmt, body: badAmount }, sigBadAmt, 'evt_bad_amt'),
      ).rejects.toThrow(BadRequestException);

      // 2. Currency mismatch
      const badCurrency = {
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_bad_cur', order_id: rzpOrderId2, amount: 186800, currency: 'USD' } } },
      };
      const rawBadCur = Buffer.from(JSON.stringify(badCurrency), 'utf8');
      const sigBadCur = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!).update(rawBadCur).digest('hex');
      await expect(
        webhookController.handleWebhook({ rawBody: rawBadCur, body: badCurrency }, sigBadCur, 'evt_bad_cur'),
      ).rejects.toThrow(BadRequestException);

      // 3. Payment failed
      const failEvent = {
        event: 'payment.failed',
        payload: { payment: { entity: { id: 'pay_fail_2', order_id: rzpOrderId2, error_description: 'Card declined' } } },
      };
      const rawFail = Buffer.from(JSON.stringify(failEvent), 'utf8');
      const sigFail = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!).update(rawFail).digest('hex');
      const failRes = await webhookController.handleWebhook({ rawBody: rawFail, body: failEvent }, sigFail, 'evt_fail_2');
      expect(failRes).toMatchObject({ received: true, status: 'FAILED' });

      // 4. Capture then Refund processed
      const okEvent = {
        event: 'payment.captured',
        payload: { payment: { entity: { id: 'pay_ok_2', order_id: rzpOrderId2, amount: 186800, currency: 'INR' } } },
      };
      const rawOk = Buffer.from(JSON.stringify(okEvent), 'utf8');
      const sigOk = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!).update(rawOk).digest('hex');
      await webhookController.handleWebhook({ rawBody: rawOk, body: okEvent }, sigOk, 'evt_ok_2');

      const refundEvent = {
        event: 'refund.processed',
        payload: { refund: { entity: { id: 'rfnd_1', payment_id: 'pay_ok_2', amount: 186800 } } },
      };
      const rawRefund = Buffer.from(JSON.stringify(refundEvent), 'utf8');
      const sigRefund = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!).update(rawRefund).digest('hex');
      await webhookController.handleWebhook({ rawBody: rawRefund, body: refundEvent }, sigRefund, 'evt_rfnd_1');

      const [refundedOrder] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId2));
      expect(refundedOrder.paymentStatus).toBe('REFUNDED');
    });
  });
