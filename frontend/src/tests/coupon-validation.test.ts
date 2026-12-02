import { describe, it, expect } from 'vitest';
import {
  calculateCouponDiscount,
  deriveCouponStatus,
  generateRandomCouponCode,
  istInputToIso,
  toIstInputValue,
  validateCouponForm,
} from '../pages/admin/coupons/couponValidation';
import type { CouponFormValues } from '../pages/admin/coupons/types';

const futureIst = toIstInputValue(new Date(Date.now() + 86400000).toISOString());

const validBase: CouponFormValues = {
  code: 'TAPTCH-SAVE20',
  discountType: 'PERCENTAGE',
  discountValue: '20',
  usageType: 'MULTIPLE_USE',
  usageLimit: '50',
  minOrderAmount: '500',
  maxDiscountAmount: '300',
  expiresAtIst: futureIst,
  description: 'Launch promo',
  isActive: true,
};

describe('couponValidation', () => {
  it('accepts valid coupon values', () => {
    expect(validateCouponForm(validBase, { isEdit: false })).toEqual({});
  });

  it('validates code format and length on create', () => {
    expect(validateCouponForm({ ...validBase, code: '' }, { isEdit: false }).code).toBeDefined();
    expect(validateCouponForm({ ...validBase, code: 'AB' }, { isEdit: false }).code).toBeDefined();
    expect(
      validateCouponForm({ ...validBase, code: 'BAD CODE!' }, { isEdit: false }).code,
    ).toBeDefined();
  });

  it('validates discount percentage 1-100', () => {
    expect(
      validateCouponForm({ ...validBase, discountValue: '0' }, { isEdit: false }).discountValue,
    ).toBeDefined();
    expect(
      validateCouponForm({ ...validBase, discountValue: '101' }, { isEdit: false }).discountValue,
    ).toBeDefined();
    expect(
      validateCouponForm({ ...validBase, discountValue: '-5' }, { isEdit: false }).discountValue,
    ).toBeDefined();
  });

  it('prevents lowering usage limit below current redemptions on edit', () => {
    expect(
      validateCouponForm(
        { ...validBase, usageLimit: '3' },
        { isEdit: true, usedCount: 5 },
      ).usageLimit,
    ).toBeDefined();
  });

  it('derives coupon status accurately', () => {
    const future = new Date(Date.now() + 60000).toISOString();
    const past = new Date(Date.now() - 60000).toISOString();

    expect(
      deriveCouponStatus({
        isActive: true,
        expiresAt: future,
        usageType: 'MULTIPLE_USE',
        usageLimit: 10,
        usedCount: 2,
      }),
    ).toBe('ACTIVE');

    expect(
      deriveCouponStatus({
        isActive: false,
        expiresAt: future,
        usageType: 'MULTIPLE_USE',
        usageLimit: 10,
        usedCount: 2,
      }),
    ).toBe('INACTIVE');

    expect(
      deriveCouponStatus({
        isActive: true,
        expiresAt: past,
        usageType: 'MULTIPLE_USE',
        usageLimit: 10,
        usedCount: 2,
      }),
    ).toBe('EXPIRED');

    expect(
      deriveCouponStatus({
        isActive: true,
        expiresAt: future,
        usageType: 'SINGLE_USE',
        usageLimit: 1,
        usedCount: 1,
      }),
    ).toBe('USED_UP');
  });

  it('calculates percentage discount with max cap and never negative', () => {
    expect(calculateCouponDiscount(1000, 20, null)).toBe(200);
    expect(calculateCouponDiscount(1000, 50, 300)).toBe(300);
    expect(calculateCouponDiscount(200, 100, null)).toBe(200);
    expect(calculateCouponDiscount(0, 20, null)).toBe(0);
  });

  it('round-trips IST datetime-local to UTC ISO without 5.5h drift', () => {
    const iso = '2026-12-10T12:30:00.000Z';
    const ist = toIstInputValue(iso);
    expect(ist).toBe('2026-12-10T18:00');
    expect(istInputToIso(ist)).toBe(iso);
  });

  it('generates TAPTCH-XXXXXX codes', () => {
    expect(generateRandomCouponCode()).toMatch(/^TAPTCH-[A-Z0-9]{6}$/);
  });
});
