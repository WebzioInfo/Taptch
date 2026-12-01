import * as crypto from 'crypto';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Razorpay = require('razorpay');
import { BadRequestException, InternalServerErrorException, Logger } from '@nestjs/common';

const logger = new Logger('RazorpayClient');

export type RazorpayMode = 'test' | 'live';

export interface RazorpayConfig {
  mode: RazorpayMode;
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}

export function getRazorpayMode(): RazorpayMode {
  const rawMode = (process.env.RAZORPAY_MODE || '').trim().toLowerCase();
  if (!rawMode) {
    return 'test';
  }
  if (rawMode === 'test' || rawMode === 'live') {
    return rawMode;
  }
  throw new InternalServerErrorException(
    `Invalid RAZORPAY_MODE "${rawMode}". Supported modes are "test" and "live".`,
  );
}

export function getRazorpayConfig(): RazorpayConfig {
  const mode = getRazorpayMode();
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

  if (!keyId || !keySecret) {
    throw new InternalServerErrorException(
      `Razorpay ${mode.toUpperCase()} credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.`,
    );
  }

  if (mode === 'test' && !keyId.startsWith('rzp_test_')) {
    throw new InternalServerErrorException(
      'RAZORPAY_MODE is "test" but RAZORPAY_KEY_ID does not start with "rzp_test_". Refusing to fall back.',
    );
  }

  if (mode === 'live' && !keyId.startsWith('rzp_live_')) {
    throw new InternalServerErrorException(
      'RAZORPAY_MODE is "live" but RAZORPAY_KEY_ID does not start with "rzp_live_". Refusing to fall back.',
    );
  }

  if (mode === 'live' && !webhookSecret) {
    throw new InternalServerErrorException(
      'RAZORPAY_WEBHOOK_SECRET is required when RAZORPAY_MODE is "live".',
    );
  }

  return { mode, keyId, keySecret, webhookSecret };
}

export function validateRazorpayStartupConfig(): void {
  try {
    const cfg = getRazorpayConfig();
    if (!cfg.webhookSecret) {
      logger.warn(
        `RAZORPAY_WEBHOOK_SECRET is not set (${cfg.mode.toUpperCase()} mode); Razorpay webhooks will be rejected.`,
      );
    } else {
      logger.log(`Razorpay ${cfg.mode.toUpperCase()} MODE configured (${cfg.keyId.slice(0, 14)}...).`);
    }
  } catch (err) {
    logger.warn((err as Error).message);
  }
}

export function createRazorpayClient(): any {
  const { keyId, keySecret } = getRazorpayConfig();
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

export function verifyRazorpayCheckoutSignature(
  storedOrderId: string,
  paymentId: string,
  signature: string,
  keySecret: string,
): boolean {
  if (!storedOrderId || !paymentId || !signature || !keySecret) {
    return false;
  }
  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${storedOrderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const actualBuf = Buffer.from(signature, 'utf8');
  return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyRazorpayWebhookSignature(
  rawBody: Buffer | string,
  signature: string,
  webhookSecret: string,
): boolean {
  if (!webhookSecret || !signature) return false;
  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const actualBuf = Buffer.from(signature, 'utf8');
  return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function assertValidInrPaise(totalAmountInr: number): number {
  const paise = Math.round(Number(totalAmountInr || 0) * 100);
  if (!Number.isFinite(paise) || paise < 100) {
    throw new BadRequestException('Order amount must be at least ₹1.00 (100 paise) for Razorpay.');
  }
  return paise;
}
