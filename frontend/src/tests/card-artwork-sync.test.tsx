// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  type CardDesign,
  STUDIO_CARD_FONTS,
  VARIANT_THEME,
  loadCardDesignDraft,
  parseLegacyQueryToCardDesign,
  saveCardDesignDraft,
} from '../types/cardDesign';
import { resolveCardDesignSync } from '../hooks/useCardDesign';
import { NfcCardArtwork } from '../components/cards/NfcCardArtwork';
import { SimpleCardStudio } from '../components/editor/SimpleCardStudio';
import { CheckoutPage } from '../pages/CheckoutPage';

vi.mock('../services/api', () => ({
  ApiClient: {
    get: vi.fn().mockResolvedValue([]),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../lib/auth/client', () => ({
  useSession: () => ({
    data: {
      user: { id: 'u1', name: 'Alex Vance', email: 'alex@taptch.com', systemRole: 'user' },
      session: { token: 't1', expiresAt: '2099-01-01' },
    },
    isLoading: false,
  }),
  signOut: vi.fn(),
}));

describe('Unified CardDesign & NfcCardArtwork Single Source of Truth', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('save -> load returns a deep-equal CardDesign with all front and back fields', () => {
    const spaceGrotesk = STUDIO_CARD_FONTS.find((f) => f.id === 'space-grotesk')!.family;
    const original: CardDesign = {
      productId: 'prod_pvc_white',
      variantId: 'var_pvc_white',
      material: 'pvc',
      surface: 'white',
      front: {
        template: 'signature-identity',
        fontFamily: spaceGrotesk,
        casing: 'title',
        spacing: 'ultra',
        foil: 'gold',
        name: 'Alexander Vance-Montgomery',
        title: 'Principal Architect',
        extra: 'https://taptch.com/alex',
      },
      back: {
        qr: {
          enabled: true,
          data: 'https://taptch.com/alexander-vance-montgomery',
          position: 'center',
          size: 168,
        },
        logo: {
          url: null,
          publicId: null,
          position: 'none',
          scale: 1,
        },
      },
    };

    const { draftId, design: saved } = saveCardDesignDraft(original);
    const loaded = loadCardDesignDraft(draftId);
    expect(loaded).toEqual(saved);
  });

  it('Studio and Checkout render the exact same NfcCardArtwork for PVC White (no black/gold TAPTCH NFC placeholder)', () => {
    const spaceGrotesk = STUDIO_CARD_FONTS.find((f) => f.id === 'space-grotesk')!.family;
    const design: CardDesign = {
      productId: 'prod_pvc_white',
      variantId: 'var_pvc_white',
      material: 'pvc',
      surface: 'white',
      front: {
        template: 'signature-identity',
        fontFamily: spaceGrotesk,
        casing: 'title',
        spacing: 'ultra',
        foil: 'dark',
        name: 'Elena Rostova',
        title: 'Creative Director',
        extra: 'elena@studio.io',
      },
      back: {
        qr: {
          enabled: true,
          data: 'https://taptch.com/elena-rostova',
          position: 'center',
          size: 168,
        },
        logo: {
          url: null,
          publicId: null,
          position: 'none',
          scale: 1,
        },
      },
    };

    const { draftId, design: saved } = saveCardDesignDraft(design);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const studioHtml = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/studio/prod_pvc_white?draftId=${draftId}`]}>
          <SimpleCardStudio
            product={{
              id: 'prod_pvc_white',
              name: 'PVC NFC Card — White',
              material: 'pvc',
              color: '#FFFFFF',
              colorName: 'White',
              basePrice: 1499,
            }}
            selectedVariant={VARIANT_THEME.pvc.white}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const checkoutHtml = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[`/checkout?draftId=${draftId}&variantId=var_pvc_white`]}>
          <Routes>
            <Route path="/checkout" element={<CheckoutPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const directBackHtml = renderToString(
      <NfcCardArtwork side="back" design={saved} variant={VARIANT_THEME.pvc.white} size="full" />,
    );

    // Both Studio and Checkout resolve the exact same design & white surface
    const resolved = resolveCardDesignSync({ draftId });
    expect(resolved.design).toEqual(saved);
    expect(resolved.variantTheme?.background).toBe('#FFFFFF');

    // Neither Studio nor Checkout nor direct back render the legacy black/gold placeholder
    expect(studioHtml).toContain('background-color:#FFFFFF');
    expect(checkoutHtml).toContain('background-color:#FFFFFF');
    expect(checkoutHtml).not.toContain('TAPTCH NFC');
    expect(directBackHtml).toContain('background-color:#FFFFFF');
    expect(directBackHtml).not.toContain('TAPTCH NFC');
  });

  it('maps legacy long checkout query params into a complete CardDesign with Studio defaults', () => {
    const params = new URLSearchParams({
      productId: 'prod_pvc_white',
      surface: 'white',
      finish: 'silver',
      style: 'signature-identity',
      name: 'Jane Doe',
      title: 'Founder',
      extra: '+91 90000 00000',
      variantId: 'var_pvc_white',
      material: 'pvc',
    });

    const mapped = parseLegacyQueryToCardDesign(params);
    expect(mapped).not.toBeNull();
    expect(mapped!.productId).toBe('prod_pvc_white');
    expect(mapped!.surface).toBe('white');
    expect(mapped!.front.template).toBe('signature-identity');
    expect(mapped!.front.fontFamily).toBe("'Inter', sans-serif");
    expect(mapped!.front.casing).toBe('uppercase');
    expect(mapped!.front.spacing).toBe('wide');
    expect(mapped!.front.name).toBe('Jane Doe');
    expect(mapped!.back.qr.enabled).toBe(true);
    expect(mapped!.back.qr.data).toBe('https://taptch.com/jane-doe');
  });

  it('Checkout shows "Design not found. Back to Studio" when no draft or query design exists', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/checkout']}>
          <Routes>
            <Route path="/checkout" element={<CheckoutPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Design not found. Back to Studio');
    expect(html).not.toContain('TAPTCH NFC');
  });
});
