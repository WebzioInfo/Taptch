import type { AdminCouponRow, CouponDerivedStatus, CouponFormValues } from './types';

const CODE_REGEX = /^[A-Z0-9-]+$/;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function toIstInputValue(iso?: string): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(date.getTime())) return '';
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}T${pad(
    ist.getUTCHours(),
  )}:${pad(ist.getUTCMinutes())}`;
}

export function istInputToIso(localValue: string): string {
  if (!localValue) return '';
  const [datePart, timePart] = localValue.split('T');
  if (!datePart || !timePart) return '';
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  if ([y, m, d, hh, mm].some((n) => !Number.isFinite(n))) return '';
  const utcMs = Date.UTC(y, m - 1, d, hh, mm) - IST_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

export function formatIstDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function generateRandomCouponCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TAPTCH-${suffix}`;
}

export function deriveCouponStatus(
  coupon: Pick<AdminCouponRow, 'isActive' | 'expiresAt' | 'usageType' | 'usageLimit' | 'usedCount'>,
  nowMs = Date.now(),
): CouponDerivedStatus {
  if (coupon.usageType === 'SINGLE_USE' && coupon.usedCount >= 1) {
    return 'USED_UP';
  }
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    return 'USED_UP';
  }
  const expMs = new Date(coupon.expiresAt).getTime();
  if (!Number.isNaN(expMs) && expMs <= nowMs) {
    return 'EXPIRED';
  }
  if (!coupon.isActive) {
    return 'INACTIVE';
  }
  return 'ACTIVE';
}

export function calculateCouponDiscount(
  subtotal: number,
  discountValue: number,
  maxDiscountAmount?: number | null,
): number {
  if (subtotal <= 0 || discountValue <= 0) return 0;
  let discount = (subtotal * discountValue) / 100;
  if (maxDiscountAmount != null && maxDiscountAmount > 0) {
    discount = Math.min(discount, maxDiscountAmount);
  }
  return Math.min(subtotal, Math.round(discount * 100) / 100);
}

export function validateCouponForm(
  values: CouponFormValues,
  options: { isEdit: boolean; usedCount?: number },
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!options.isEdit) {
    const code = values.code.trim().toUpperCase();
    if (code.length < 3 || code.length > 32) {
      errors.code = 'Coupon code must be between 3 and 32 characters.';
    } else if (!CODE_REGEX.test(code)) {
      errors.code = 'Use only A–Z, 0–9, and hyphens.';
    }
  }

  const discount = Number(values.discountValue);
  if (!values.discountValue.trim() || !Number.isFinite(discount)) {
    errors.discountValue =
      values.discountType === 'FIXED_AMOUNT'
        ? 'Enter a valid discount amount.'
        : 'Enter a valid percentage.';
  } else if (values.discountType === 'FIXED_AMOUNT') {
    if (discount < 1 || discount > 1000000) {
      errors.discountValue = 'Discount amount must be between ₹1 and ₹10,00,000.';
    }
  } else if (discount < 1 || discount > 100) {
    errors.discountValue = 'Discount must be between 1% and 100%.';
  }

  if (values.usageType === 'MULTIPLE_USE' && values.usageLimit.trim()) {
    const limit = Number(values.usageLimit);
    if (!Number.isInteger(limit) || limit < 1) {
      errors.usageLimit = 'Usage limit must be a positive whole number.';
    } else if (options.isEdit && options.usedCount != null && limit < options.usedCount) {
      errors.usageLimit = `Cannot be lower than current redemptions (${options.usedCount}).`;
    }
  }

  if (values.minOrderAmount.trim()) {
    const min = Number(values.minOrderAmount);
    if (!Number.isFinite(min) || min < 0) {
      errors.minOrderAmount = 'Minimum order value cannot be negative.';
    }
  }

  if (values.maxDiscountAmount.trim()) {
    const cap = Number(values.maxDiscountAmount);
    if (!Number.isFinite(cap) || cap < 0) {
      errors.maxDiscountAmount = 'Max discount cap cannot be negative.';
    }
  }

  const iso = istInputToIso(values.expiresAtIst);
  if (!iso) {
    errors.expiresAtIst = 'Expiry date & time (IST) is required.';
  } else if (!options.isEdit && new Date(iso).getTime() <= Date.now()) {
    errors.expiresAtIst = 'Expiry date & time must be in the future.';
  }

  if (values.description.trim().length > 500) {
    errors.description = 'Description must be at most 500 characters.';
  }

  return errors;
}

export function formatCouponInr(amount?: number | null): string {
  if (amount == null || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
