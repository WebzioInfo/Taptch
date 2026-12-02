import { describe, it, expect } from 'vitest';
import {
  isValidProductImageUrl,
  normalizeHexColor,
  validateProductForm,
} from '../pages/admin/products/productValidation';
import type { ProductFormValues } from '../pages/admin/products/types';

const validBase: ProductFormValues = {
  name: 'Matte Black NFC Card',
  material: 'pvc',
  basePrice: '1499',
  finish: 'Matte',
  colorName: 'Obsidian Black',
  color: '#111111',
  description: 'Premium matte NFC business card.',
  imageUrl: '/products/matte-black.png',
  stockStatus: 'IN_STOCK',
  isActive: true,
};

describe('productValidation', () => {
  it('accepts valid product values', () => {
    expect(validateProductForm(validBase)).toEqual({});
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

  it('validates and normalizes hex colours', () => {
    expect(normalizeHexColor('#fff')).toBe('#FFFFFF');
    expect(validateProductForm({ ...validBase, color: '#161616' }).color).toBeUndefined();
    expect(validateProductForm({ ...validBase, color: '#FFF' }).color).toBeUndefined();
    expect(validateProductForm({ ...validBase, color: '#12' }).color).toBeDefined();
    expect(validateProductForm({ ...validBase, color: '123456' }).color).toBeDefined();
    expect(validateProductForm({ ...validBase, color: '#GGGGGG' }).color).toBeDefined();
  });

  it('validates image URLs and blocks javascript:/data: URLs', () => {
    expect(isValidProductImageUrl('')).toBe(true);
    expect(isValidProductImageUrl('/products/card.png')).toBe(true);
    expect(isValidProductImageUrl('https://cdn.example.com/card.png')).toBe(true);
    expect(isValidProductImageUrl('javascript:alert(1)')).toBe(false);
    expect(isValidProductImageUrl('data:text/html,<script>')).toBe(false);
    expect(isValidProductImageUrl('not-a-url')).toBe(false);
  });
});
