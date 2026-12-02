import type { ProductFormValues } from './types';

const HEX_REGEX = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;

export function normalizeHexColor(val: string): string {
  const trimmed = val.trim();
  if (trimmed.length === 4) {
    return (
      '#' +
      trimmed[1] +
      trimmed[1] +
      trimmed[2] +
      trimmed[2] +
      trimmed[3] +
      trimmed[3]
    ).toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function isValidProductImageUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:')) {
    return false;
  }
  if (trimmed.startsWith('/products/')) {
    return trimmed.length > '/products/'.length;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateProductForm(values: ProductFormValues): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = values.name.trim();
  if (name.length < 2) {
    errors.name = 'Product name must be at least 2 characters.';
  } else if (name.length > 128) {
    errors.name = 'Product name must be at most 128 characters.';
  }

  if (values.material !== 'pvc' && values.material !== 'metal') {
    errors.material = 'Type must be PVC or Metal.';
  }

  const price = Number(values.basePrice);
  if (!values.basePrice.trim() || !Number.isFinite(price)) {
    errors.basePrice = 'Enter a valid numeric price.';
  } else if (price <= 0) {
    errors.basePrice = 'Price must be greater than ₹0.';
  } else if (price > 1000000) {
    errors.basePrice = 'Price must be at most ₹10,00,000.';
  }

  if (!values.colorName.trim()) {
    errors.colorName = 'Colour name is required.';
  } else if (values.colorName.trim().length > 64) {
    errors.colorName = 'Colour name must be at most 64 characters.';
  }

  if (!HEX_REGEX.test(values.color.trim())) {
    errors.color = 'Colour hex must be #RRGGBB or #RGB.';
  }

  const desc = values.description.trim();
  if (desc.length < 2) {
    errors.description = 'Description must be at least 2 characters.';
  } else if (desc.length > 2000) {
    errors.description = 'Description must be at most 2000 characters.';
  }

  if (!isValidProductImageUrl(values.imageUrl)) {
    errors.imageUrl = 'Image URL must be a valid http(s) URL or /products/ path.';
  }

  return errors;
}

export function formatInrPrice(amount: number | string): string {
  const num = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}
