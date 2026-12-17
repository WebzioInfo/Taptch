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
      <MemoryRouter initialEntries={['/plans']}>
        <QueryClientProvider client={qc}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/plans" element={<PricingPage />} />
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

describe('Profile plans (/plans)', () => {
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

  it('offers card-free creation and keeps paid enquiries separate by audience', async () => {
    vi.spyOn(ApiClient, 'get').mockResolvedValue(null);
    renderPricing();
    await flush();
    expect(container.querySelector('a[href="/builder/new"]')).toBeTruthy();
    expect(container.querySelector('a[href="/shop"]')).toBeTruthy();
    expect(container.textContent).toContain('Ask about Professional');
    const toggle = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Business')!;
    act(() => toggle.click());
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(container.textContent).toContain('Ask about Business');
    expect(container.textContent).not.toContain('Ask about Professional');
    expect(container.querySelector('article a[href^="mailto:"]')).toBeTruthy();
    expect(container.querySelectorAll('details')).toHaveLength(3);
  });
});
