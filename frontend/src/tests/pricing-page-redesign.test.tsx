// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PublicLayout } from '../layouts/PublicLayout';
import { PricingPage } from '../pages/PricingPage';
import { ApiClient } from '../services/api';

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

function renderPricing() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/pricing']}>
        <QueryClientProvider client={qc}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/pricing" element={<PricingPage />} />
            </Route>
          </Routes>
        </QueryClientProvider>
      </MemoryRouter>,
    );
  });
}

async function flush(ms = 30) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

describe('Stitch Pricing Page Redesign (/pricing)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('renders real plan data, comparison rows, popular Mini panel, and opens mobile carousel on Mini (03 / 04)', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') return { user: null, session: null };
      return null;
    });

    renderPricing();
    await flush();

    const text = container.textContent || '';
    expect(text).toContain('(Pricing) 4 plans');
    expect(text).toContain('Simple yearly plans.');
    expect(text).toContain('Endless taps.');

    // Real Nano content (NOT Stitch invented copy)
    expect(text).toContain('Essential digital identity for individual professionals and graduates.');
    expect(text).toContain('Instant vCard Download');
    expect(text).toContain('7-Day Analytics Retention');
    expect(text).not.toContain('Unlimited taps & QR scans');
    expect(text).not.toContain('Standard contact save');

    // Popular panel is Mini
    const popularArticle = container.querySelector('article[data-popular="true"]');
    expect(popularArticle?.textContent).toContain('Mini');
    expect(popularArticle?.textContent).toContain('₹1,499');

    // Mobile carousel opens on Mini (03 / 04) and MINI tab is selected
    expect(text).toContain('03 / 04');
    const selectedTab = container.querySelector('[role="tablist"][aria-label="Pricing plan selector"] [aria-selected="true"]');
    expect(selectedTab?.textContent?.trim()).toBe('Mini');

    // Real comparison table rows
    expect(text).toContain('Every plan, side by side.');
    expect(text).toContain('Digital Profiles');
    expect(text).toContain('Linked Businesses');
    expect(text).toContain('Themes Access');
    expect(text).toContain('Products & Catalogue');
    expect(text).toContain('UPI Payment Link');
    expect(text).toContain('PDF Brochures');
    expect(text).toContain('Custom Domain Support');

    // Logged-out CTAs
    const links = Array.from(container.querySelectorAll('a')).map((a) => ({
      text: a.textContent?.trim(),
      href: a.getAttribute('href'),
    }));
    expect(links.some((l) => l.text === 'Start Free' && l.href === '/register')).toBe(true);
    expect(links.some((l) => l.text === 'Get Micro' && l.href === '/register?plan=micro')).toBe(true);
    expect(links.some((l) => l.text === 'Get Mini' && l.href === '/register?plan=mini')).toBe(true);
    expect(links.some((l) => l.text === 'Get Max' && l.href === '/register?plan=max')).toBe(true);

    // Closing black section
    expect(text).toContain('Start free. Upgrade when you grow.');
    expect(text).toContain('Nano is free forever.');
  });

  it('shows shimmering loading lines while session/entitlements load', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(() => new Promise(() => {}));

    renderPricing();
    await flush(10);

    const pulses = container.querySelectorAll('.animate-pulse');
    expect(pulses.length).toBeGreaterThan(10);
  });

  it('shows Current plan (disabled) and Upgrade to <Plan> when logged in', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return { user: { id: 'u-1', name: 'Ananya', email: 'a@example.com' }, session: { token: 't' } };
      }
      if (url === '/api/v1/entitlements/me') {
        return { tier: 'micro' };
      }
      return null;
    });

    renderPricing();
    await flush(40);

    const disabledCurrent = Array.from(container.querySelectorAll('button[disabled]')).filter(
      (b) => b.textContent?.trim() === 'Current plan',
    );
    expect(disabledCurrent.length).toBeGreaterThanOrEqual(1);

    const text = container.textContent || '';
    expect(text).toContain('Upgrade to Nano');
    expect(text).toContain('Upgrade to Mini');
    expect(text).toContain('Upgrade to Max');
  });

  it('shows quiet error message with Try again button when entitlements fail to load', async () => {
    let attempts = 0;
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return { user: { id: 'u-1', name: 'Ananya', email: 'a@example.com' }, session: { token: 't' } };
      }
      if (url === '/api/v1/entitlements/me') {
        attempts += 1;
        if (attempts === 1) throw new Error('Network down');
        return { tier: 'mini' };
      }
      return null;
    });

    renderPricing();
    await flush(40);

    expect(container.textContent).toContain('Unable to load your active subscription details.');
    const retryBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Try again',
    );
    expect(retryBtn).toBeTruthy();

    act(() => {
      retryBtn?.click();
    });
    await flush(40);

    expect(attempts).toBe(2);
    expect(container.textContent).toContain('Current plan');
  });
});
