export type TaxMethod = 'exclusive' | 'inclusive';

export interface TaxSettingsDto {
  id?: string;
  gstEnabled: boolean;
  gstRate: number;
  taxMethod: TaxMethod;
  taxLabel: string;
  gstin: string | null;
  updatedAt?: string;
}

export interface TaxFormValues {
  gstEnabled: boolean;
  gstRate: string;
  taxMethod: TaxMethod;
  taxLabel: string;
  gstin: string;
}

const VALID_GST_STATE_CODES = new Set([
  '01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18','19',
  '20','21','22','23','24','25','26','27','28','29','30','31','32','33','34','35','36','37','38','97',
]);
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function isValidGstin(raw: string): boolean {
  const upper = raw.trim().toUpperCase();
  if (!upper) return true;
  return GSTIN_REGEX.test(upper) && VALID_GST_STATE_CODES.has(upper.slice(0, 2));
}

export function validateTaxForm(values: TaxFormValues): {
  errors: Record<string, string>;
  parsed: Omit<TaxSettingsDto, 'id' | 'updatedAt'> | null;
} {
  const errors: Record<string, string> = {};

  const rateRaw = values.gstRate.trim();
  let rateNum = 0;
  if (!rateRaw || !/^\d+(\.\d{1,2})?$/.test(rateRaw)) {
    errors.gstRate = 'Enter a valid rate between 0 and 100 (max 2 decimals).';
  } else {
    rateNum = Number(rateRaw);
    if (!Number.isFinite(rateNum) || rateNum < 0 || rateNum > 100) {
      errors.gstRate = 'GST rate must be between 0% and 100%.';
    }
  }

  const labelTrimmed = values.taxLabel.trim();
  if (values.gstEnabled && !labelTrimmed) {
    errors.taxLabel = 'Tax display label is required when GST is enabled.';
  } else if (labelTrimmed.length > 32) {
    errors.taxLabel = 'Tax display label must be at most 32 characters.';
  } else if (/[<>]/.test(labelTrimmed)) {
    errors.taxLabel = 'Tax display label must be plain text without HTML.';
  }

  const gstinUpper = values.gstin.trim().toUpperCase();
  if (gstinUpper && !isValidGstin(gstinUpper)) {
    errors.gstin = 'Enter a valid 15-character Indian GSTIN (e.g. 29ABCDE1234F1Z5).';
  }

  if (Object.keys(errors).length > 0) {
    return { errors, parsed: null };
  }

  return {
    errors,
    parsed: {
      gstEnabled: values.gstEnabled,
      gstRate: rateNum,
      taxMethod: values.taxMethod,
      taxLabel: labelTrimmed || 'GST',
      gstin: gstinUpper || null,
    },
  };
}

export function formatTaxInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}
