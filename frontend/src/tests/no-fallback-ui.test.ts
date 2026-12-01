import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Zero Fallback UI Architecture Guard', () => {
  const readPage = (relPath: string) =>
    fs.readFileSync(path.resolve(__dirname, '..', relPath), 'utf8');

  it('NfcCardsPage never substitutes FALLBACK_PRODUCTS when API data is empty or loading', () => {
    const src = readPage('pages/NfcCardsPage.tsx');
    expect(src).not.toMatch(/\?\s*productsData\s*:\s*FALLBACK_PRODUCTS/);
  });

  it('DesignStudioPage does not define DEFAULT_CARD_PRODUCT fallback', () => {
    const src = readPage('pages/DesignStudioPage.tsx');
    expect(src).not.toContain('DEFAULT_CARD_PRODUCT');
  });

  it('CheckoutPage never falls back to hardcoded prod_pvc_black in resolvedProductId', () => {
    const src = readPage('pages/CheckoutPage.tsx');
    expect(src).not.toMatch(/resolvedProductId\s*=.*\|\|\s*['"]prod_pvc_black['"]/);
  });
});
