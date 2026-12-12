import type { ProductFormValues } from './types';

export const PRODUCT_IMAGE_MAX_COUNT = 8;
export const PRODUCT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const PRODUCT_IMAGE_ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function isValidProductImageUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:')) {
    return false;
  }
  if (trimmed.startsWith('/products/') || trimmed.startsWith('/assets/')) {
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

  const desc = values.description.trim();
  if (desc.length < 2) {
    errors.description = 'Description must be at least 2 characters.';
  } else if (desc.length > 2000) {
    errors.description = 'Description must be at most 2000 characters.';
  }

  if (values.images.length > PRODUCT_IMAGE_MAX_COUNT) {
    errors.images = `At most ${PRODUCT_IMAGE_MAX_COUNT} images allowed per product.`;
  } else if (values.images.some((img) => !isValidProductImageUrl(img.url))) {
    errors.images = 'One or more image URLs are invalid.';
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
