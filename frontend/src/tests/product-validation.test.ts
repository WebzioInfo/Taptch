import { describe, it, expect } from 'vitest';
import {
  PRODUCT_IMAGE_MAX_COUNT,
  isValidProductImageUrl,
  validateProductForm,
} from '../pages/admin/products/productValidation';
import type { ProductFormValues } from '../pages/admin/products/types';

const validBase: ProductFormValues = {
  name: 'Matte Black NFC Card',
  material: 'pvc',
  basePrice: '1499',
  finish: 'Matte',
  description: 'Premium matte NFC business card.',
  images: [{ url: '/products/matte-black.png', isPrimary: true, position: 0 }],
  stockStatus: 'IN_STOCK',
  isActive: true,
};

describe('productValidation', () => {
  it('accepts valid product values without colour fields', () => {
    expect(validateProductForm(validBase)).toEqual({});
    expect(validateProductForm({ ...validBase, images: [] })).toEqual({});
  });

  it('rejects empty, whitespace, and over-long names', () => {
    expect(validateProductForm({ ...validBase, name: '' }).name).toBeDefined();
    expect(validateProductForm({ ...validBase, name: '   ' }).name).toBeDefined();
    expect(validateProductForm({ ...validBase, name: 'a'.repeat(129) }).name).toBeDefined();
  });

  it('rejects zero, negative, non-numeric, and absurdly large prices', () => {
    expect(validateProductForm({ ...validBase, basePrice: '0' }).basePrice).toBeDefined();
    expect(validateProductForm({ ...validBase, basePrice: '-100' }).basePrice).toBeDefined();
    expect(validateProductForm({ ...validBase, basePrice: 'abc' }).basePrice).toBeDefined();
    expect(validateProductForm({ ...validBase, basePrice: '1000001' }).basePrice).toBeDefined();
  });

  it('enforces max 8 images per product', () => {
    const nineImages = Array.from({ length: PRODUCT_IMAGE_MAX_COUNT + 1 }, (_, i) => ({
      url: `https://res.cloudinary.com/taptch/image/upload/v1/img-${i}.png`,
    }));
    expect(validateProductForm({ ...validBase, images: nineImages }).images).toBeDefined();
  });

  it('validates image URLs and blocks javascript:/data: URLs', () => {
    expect(isValidProductImageUrl('')).toBe(false);
    expect(isValidProductImageUrl('/products/card.png')).toBe(true);
    expect(isValidProductImageUrl('https://cdn.example.com/card.png')).toBe(true);
    expect(isValidProductImageUrl('javascript:alert(1)')).toBe(false);
    expect(isValidProductImageUrl('data:text/html,<script>')).toBe(false);
    expect(isValidProductImageUrl('not-a-url')).toBe(false);
  });
});
