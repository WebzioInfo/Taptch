import { describe, it, expect } from 'vitest';
import {
  formatTaxInr,
  isValidGstin,
  validateTaxForm,
  type TaxFormValues,
} from '../pages/admin/tax/taxValidation';

const validBase: TaxFormValues = {
  gstEnabled: true,
  gstRate: '18',
  taxMethod: 'exclusive',
  taxLabel: 'GST',
  gstin: '29ABCDE1234F1Z5',
};

describe('taxValidation', () => {
  it('accepts valid GST settings', () => {
    const res = validateTaxForm(validBase);
    expect(res.errors).toEqual({});
    expect(res.parsed?.gstRate).toBe(18);
    expect(res.parsed?.gstin).toBe('29ABCDE1234F1Z5');
  });

  it('rejects negative, > 100, non-numeric, and > 2 decimal rates', () => {
    expect(validateTaxForm({ ...validBase, gstRate: '-5' }).errors.gstRate).toBeDefined();
    expect(validateTaxForm({ ...validBase, gstRate: '101' }).errors.gstRate).toBeDefined();
    expect(validateTaxForm({ ...validBase, gstRate: 'abc' }).errors.gstRate).toBeDefined();
    expect(validateTaxForm({ ...validBase, gstRate: '18.123' }).errors.gstRate).toBeDefined();
  });

  it('validates taxLabel when GST is enabled and rejects HTML', () => {
    expect(validateTaxForm({ ...validBase, taxLabel: '' }).errors.taxLabel).toBeDefined();
    expect(
      validateTaxForm({ ...validBase, taxLabel: '<b>GST</b>' }).errors.taxLabel,
    ).toBeDefined();
  });

  it('validates Indian GSTIN format and state codes, stores empty as null', () => {
    expect(isValidGstin('29ABCDE1234F1Z5')).toBe(true);
    expect(isValidGstin('99ABCDE1234F1Z5')).toBe(false); // invalid state code 99
    expect(isValidGstin('INVALID')).toBe(false);
    const res = validateTaxForm({ ...validBase, gstin: '  ' });
    expect(res.errors).toEqual({});
    expect(res.parsed?.gstin).toBeNull();
  });

  it('formats INR amounts', () => {
    expect(formatTaxInr(1499)).toBe('₹1,499');
  });
});
