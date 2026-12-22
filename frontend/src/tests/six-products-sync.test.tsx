import { SIX_PRODUCTS } from './card-products.fixture';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DesignStudioPage } from '../pages/DesignStudioPage';
import { SimpleCardStudio } from '../components/editor/SimpleCardStudio';
import { CheckoutPage } from '../pages/CheckoutPage';

vi.mock('../lib/auth/client', () => ({
  useSession: () => ({
    data: {
      user: { id: 'usr_sync_1', name: 'Aarav Mehta', email: 'aarav@taptch.com' },
      session: { token: 'tok_sync' },
    },
    isPending: false,
  }),
}));

describe('6-Product State Synchronization (Studio Skeleton -> Studio -> Checkout)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('DesignStudioPage renders card skeleton on initial load instead of flashing a Black Card', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/studio/prod_metal_rose_gold']}>
        <Routes>
          <Route path="/studio/:productId" element={<DesignStudioPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(html).toContain('aria-label="Loading NFC Card Design Studio"');
    expect(html).toContain('animate-pulse');
    expect(html).not.toContain('ALEX VANCE');
    expect(html).not.toContain('background-color:#000000');
  });

  it.each(SIX_PRODUCTS)(
    'SimpleCardStudio renders $name with exact solid background $color and no color picker',
    (prod) => {
      const html = renderToString(
        <MemoryRouter>
          <SimpleCardStudio product={prod} />
        </MemoryRouter>,
      );

      expect(html).toContain(prod.name);
      expect(html).toContain(`background-color:${prod.themeConfig.background}`);
      expect(html).not.toContain('linear-gradient');
      expect(html).not.toContain('radial-gradient');
    },
  );

  it.each(SIX_PRODUCTS)(
    'CheckoutPage displays $name ($colorName) with its exact image and price, without card material/color selectors',
    (prod) => {
      const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      qc.setQueryData(['public', 'product', prod.id], prod);
      qc.setQueryData(['shipping-settings'], { shippingEnabled: false });
      qc.setQueryData(['tax-settings'], { gstEnabled: false });

      const html = renderToString(
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[`/checkout?productId=${prod.id}`]}>
            <CheckoutPage />
          </MemoryRouter>
        </QueryClientProvider>,
      );

      expect(html).toContain('Selected NFC Smart Card');
      expect(html).toContain(prod.name);
      expect(html).toContain(prod.colorName);
      expect(html).toContain(prod.color);
      expect(html).not.toContain('TAPTCH NFC');
      expect(html).toContain(prod.basePrice.toLocaleString('en-IN'));
      expect(html).not.toContain('Choose Your NFC Smart Card');
    },
  );
});
