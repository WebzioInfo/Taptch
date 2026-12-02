import { describe, it, expect } from 'vitest';
import {
  formatShippingInr,
  validateShippingForm,
  type ShippingFormValues,
} from '../pages/admin/shipping/shippingValidation';

const validBase: ShippingFormValues = {
  shippingEnabled: true,
  defaultShippingCharge: '99',
  freeShippingEnabled: true,
  freeShippingThreshold: '1500',
  minOrderAmount: '200',
  maxOrderAmount: '50000',
  minShippingCharge: '50',
  maxShippingCharge: '250',
};

describe('shippingValidation', () => {
  it('accepts valid shipping settings', () => {
    const res = validateShippingForm(validBase);
    expect(res.errors).toEqual({});
    expect(res.parsed?.defaultShippingCharge).toBe(99);
  });

  it('rejects negative numbers, letters, and > 2 decimals', () => {
    expect(
      validateShippingForm({ ...validBase, defaultShippingCharge: '-10' }).errors
        .defaultShippingCharge,
    ).toBeDefined();
    expect(
      validateShippingForm({ ...validBase, defaultShippingCharge: 'abc' }).errors
        .defaultShippingCharge,
    ).toBeDefined();
    expect(
      validateShippingForm({ ...validBase, defaultShippingCharge: '99.999' }).errors
        .defaultShippingCharge,
    ).toBeDefined();
  });

  it('rejects maxShippingCharge < minShippingCharge when cap > 0, allows cap 0', () => {
    expect(
      validateShippingForm({ ...validBase, minShippingCharge: '100', maxShippingCharge: '50' })
        .errors.maxShippingCharge,
    ).toBeDefined();
    expect(
      validateShippingForm({ ...validBase, minShippingCharge: '100', maxShippingCharge: '0' })
        .errors.maxShippingCharge,
    ).toBeUndefined();
  });

  it('rejects minOrderAmount > maxOrderAmount and stores empty optionals as null', () => {
    expect(
      validateShippingForm({ ...validBase, minOrderAmount: '5000', maxOrderAmount: '1000' })
        .errors.minOrderAmount,
    ).toBeDefined();
    const res = validateShippingForm({ ...validBase, minOrderAmount: '', maxOrderAmount: '' });
    expect(res.parsed?.minOrderAmount).toBeNull();
    expect(res.parsed?.maxOrderAmount).toBeNull();
  });

  it('formats INR amounts', () => {
    expect(formatShippingInr(1499)).toBe('₹1,499');
  });
});
