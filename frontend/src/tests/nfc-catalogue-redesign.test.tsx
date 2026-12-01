// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NfcCardsPage } from '../pages/NfcCardsPage';
import { ApiClient } from '../services/api';

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

function renderCatalogue() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/nfc-cards']}>
        <QueryClientProvider client={qc}>
          <NfcCardsPage />
        </QueryClientProvider>
      </MemoryRouter>,
    );
  });
}

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 25));
  });
}

describe('Redesigned NFC Card Catalogue (/nfc-cards)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') return { user: null, session: null };
      if (url === '/api/v1/products') {
        return [
          {
            id: 'prod_pvc_black',
            name: 'PVC NFC Card — Black',
            slug: 'pvc-nfc-card-black',
            category: 'PVC NFC Cards',
            material: 'pvc',
            colorName: 'Black',
            color: '#000000',
            imageUrl: '/products/pvc-black.svg',
            description: 'Matte black PVC card.',
            basePrice: 1499,
            isActive: true,
          },
          {
            id: 'prod_metal_gold',
            name: 'Metal NFC Card — Gold',
            slug: 'metal-nfc-card-gold',
            category: 'Metal NFC Cards',
            material: 'metal',
            colorName: 'Gold',
            color: '#D4AF37',
            imageUrl: '/products/metal-gold.svg',
            description: 'Brushed gold metal card.',
            basePrice: 2499,
            isActive: false,
          },
        ];
      }
      if (url.includes('/templates')) return [{ id: 'tpl_1' }];
      return [];
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('renders computed counts, staggered grid, out-of-stock state, and filters/search/empty state', async () => {
    renderCatalogue();
    await flush();

    expect(container.textContent).toContain('2 products');
    expect(container.textContent).toContain('All cards (2)');
    expect(container.textContent).toContain('PVC NFC Cards (1)');
    expect(container.textContent).toContain('Metal NFC Cards (1)');
    expect(container.textContent).toContain('PVC or metal? Quick answer.');
    expect(container.textContent).toContain('Your card, your finish, your first tap.');

    // Out-of-stock card has opacity-55, Out of stock label, and disabled Customize button
    const articles = Array.from(container.querySelectorAll('article'));
    expect(articles).toHaveLength(2);
    expect(articles[1].className).toContain('opacity-55');
    expect(articles[1].textContent).toContain('Out of stock');
    const customizeBtns = articles[1].querySelectorAll('button');
    expect((customizeBtns[0] as HTMLButtonElement).disabled).toBe(true);

    // Filter to PVC
    const pvcTab = Array.from(container.querySelectorAll('[role="tab"]')).find((t) =>
      t.textContent?.includes('PVC NFC Cards'),
    ) as HTMLButtonElement;
    act(() => pvcTab.click());
    await flush();
    expect(container.querySelectorAll('article')).toHaveLength(1);
    expect(container.textContent).toContain('1 product');

    // Empty search -> "No cards match that." + "Clear filters"
    const input = container.querySelector('input[type="search"]') as HTMLInputElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, 'nonexistent_finish');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();
    expect(container.textContent).toContain('No cards match that.');

    const clearBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Clear filters'),
    ) as HTMLButtonElement;
    act(() => clearBtn.click());
    await flush();
    expect(container.querySelectorAll('article')).toHaveLength(2);
  });
});
