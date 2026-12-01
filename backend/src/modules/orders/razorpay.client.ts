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
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const rawMode = (process.env.RAZORPAY_MODE || '').trim().toLowerCase();

  if (keyId.startsWith('rzp_live_')) {
    if (rawMode && rawMode !== 'live') {
      throw new InternalServerErrorException(
        `RAZORPAY_MODE assertion "${rawMode}" disagrees with RAZORPAY_KEY_ID prefix "rzp_live_".`,
      );
    }
    return 'live';
  }
  if (keyId.startsWith('rzp_test_')) {
    if (rawMode && rawMode !== 'test') {
      throw new InternalServerErrorException(
        `RAZORPAY_MODE assertion "${rawMode}" disagrees with RAZORPAY_KEY_ID prefix "rzp_test_".`,
      );
    }
    return 'test';
  }

  if (rawMode === 'test' || rawMode === 'live') {
    return rawMode;
  }
  return 'test';
}

export function getRazorpayConfig(): RazorpayConfig {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

  if (!keyId || !keySecret) {
    throw new InternalServerErrorException(
      'Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured.',
    );
  }

  if (!keyId.startsWith('rzp_live_') && !keyId.startsWith('rzp_test_')) {
    throw new InternalServerErrorException(
      'RAZORPAY_KEY_ID must start with "rzp_live_" or "rzp_test_".',
    );
  }

  const mode = getRazorpayMode();

  if (mode === 'live' && !webhookSecret) {
    throw new InternalServerErrorException(
      'RAZORPAY_WEBHOOK_SECRET is required when Razorpay is in live mode.',
    );
  }

  return { mode, keyId, keySecret, webhookSecret };
}

export function validateRazorpayStartupConfig(): void {
  const rawMode = (process.env.RAZORPAY_MODE || '').trim().toLowerCase();
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  if (rawMode && keyId) {
    // Fail fast at startup if RAZORPAY_MODE assertion disagrees with key prefix
    getRazorpayMode();
  }
  try {
    const cfg = getRazorpayConfig();
    logger.log(`Razorpay mode=${cfg.mode} keyPrefix=${cfg.keyId.slice(0, 8)}`);
    if (!cfg.webhookSecret) {
      logger.warn(
        `RAZORPAY_WEBHOOK_SECRET is not set (${cfg.mode} mode); Razorpay webhooks will be rejected.`,
      );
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
