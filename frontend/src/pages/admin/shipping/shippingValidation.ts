export interface ShippingSettingsDto {
  id: string;
  shippingEnabled: boolean;
  defaultShippingCharge: number;
  freeShippingEnabled: boolean;
  freeShippingThreshold: number;
  minOrderAmount: number | null;
  maxOrderAmount: number | null;
  minShippingCharge: number;
  maxShippingCharge: number;
  updatedAt?: string;
}

export interface ShippingFormValues {
  shippingEnabled: boolean;
  defaultShippingCharge: string;
  freeShippingEnabled: boolean;
  freeShippingThreshold: string;
  minOrderAmount: string;
  maxOrderAmount: string;
  minShippingCharge: string;
  maxShippingCharge: string;
}

function validateMoneyField(
  raw: string,
  required: boolean,
): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return required ? { value: null, error: 'This field is required.' } : { value: null };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { value: null, error: 'Enter a valid non-negative amount (max 2 decimals).' };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) {
    return { value: null, error: 'Amount cannot be negative.' };
  }
  if (num > 1000000) {
    return { value: null, error: 'Amount cannot exceed ₹10,00,000.' };
  }
  return { value: num };
}

export function validateShippingForm(values: ShippingFormValues): {
  errors: Record<string, string>;
  parsed: Omit<ShippingSettingsDto, 'id' | 'updatedAt'> | null;
} {
  const errors: Record<string, string> = {};

  const def = validateMoneyField(values.defaultShippingCharge, true);
  if (def.error) errors.defaultShippingCharge = def.error;

  const thresh = validateMoneyField(values.freeShippingThreshold, true);
  if (thresh.error) errors.freeShippingThreshold = thresh.error;

  const minShip = validateMoneyField(values.minShippingCharge, true);
  if (minShip.error) errors.minShippingCharge = minShip.error;

  const maxShip = validateMoneyField(values.maxShippingCharge, true);
  if (maxShip.error) errors.maxShippingCharge = maxShip.error;

  const minOrder = validateMoneyField(values.minOrderAmount, false);
  if (minOrder.error) errors.minOrderAmount = minOrder.error;

  const maxOrder = validateMoneyField(values.maxOrderAmount, false);
  if (maxOrder.error) errors.maxOrderAmount = maxOrder.error;

  if (
    maxShip.value != null &&
    minShip.value != null &&
    maxShip.value > 0 &&
    maxShip.value < minShip.value
  ) {
    errors.maxShippingCharge =
      'Maximum shipping charge must be at least the minimum charge (or 0 for no cap).';
  }

  if (
    minOrder.value != null &&
    maxOrder.value != null &&
    minOrder.value > maxOrder.value
  ) {
    errors.minOrderAmount = 'Minimum order amount cannot exceed maximum order amount.';
  }

  if (Object.keys(errors).length > 0) {
    return { errors, parsed: null };
  }

  return {
    errors,
    parsed: {
      shippingEnabled: values.shippingEnabled,
      defaultShippingCharge: def.value ?? 0,
      freeShippingEnabled: values.freeShippingEnabled,
      freeShippingThreshold: thresh.value ?? 0,
      minOrderAmount: minOrder.value,
      maxOrderAmount: maxOrder.value,
      minShippingCharge: minShip.value ?? 0,
      maxShippingCharge: maxShip.value ?? 0,
    },
  };
}

export function formatShippingInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatIstDateTime(iso?: string): string {
  if (!iso) return '—';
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
