// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PublicLayout } from '../layouts/PublicLayout';
import { HomePage } from '../pages/HomePage';
import { ApiClient } from '../services/api';

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

function renderHome(route = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[route]}>
        <QueryClientProvider client={qc}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
            </Route>
          </Routes>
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

describe('Stitch Landing Page Redesign (HomePage)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return { user: null, session: null };
      }
      if (url === '/api/v1/templates') {
        return [];
      }
      return null;
    });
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

  it('renders unified SiteNavbar (3 links), remaining landing sections in order, and SiteFooter', async () => {
    renderHome('/');
    await flush();

    const sections = container.querySelectorAll(
      '#hero, #nfc-experience, #products, #how-it-works, #digital-profile, #get-taptch',
    );
    expect(Array.from(sections, section => section.id)).toEqual([
      'hero', 'nfc-experience', 'products', 'how-it-works', 'digital-profile', 'get-taptch',
    ]);
    expect(container.querySelector('#hero a[href="/shop"]')).toBeTruthy();
    expect(container.querySelector('#hero a[href="#how-it-works"]')).toBeTruthy();
    expect(container.querySelector('#get-taptch a[href="/shop"]')).toBeTruthy();
    const links = Array.from(container.querySelectorAll('a'), link => link.getAttribute('href'));
    expect(links).toEqual(expect.arrayContaining(['/shop', '/benefits', '/plans', '/login', '/register']));
    expect(container.querySelector('footer')).toBeTruthy();
  });

  it('shows the same public links in desktop, mobile and footer navigation', async () => {
    renderHome('/');
    await flush();
    const expected = [
      ['Shop', '/shop'],
      ['Benefits', '/benefits'],
      ['Plans', '/plans'],
    ];
    for (const label of ['Primary', 'Mobile navigation']) {
      if (label === 'Mobile navigation') {
        act(() => {
          container.querySelector<HTMLButtonElement>('header button[aria-label="Open menu"]')?.click();
        });
        await flush();
      }
      const links = Array.from(container.querySelectorAll('nav[aria-label="' + label + '"] a'));
      expect(links.map(a => [a.firstElementChild?.textContent?.trim(), a.getAttribute('href')])).toEqual(expected);
      if (label === 'Mobile navigation') {
        expect(links.map(a => a.lastElementChild?.textContent?.trim())).toEqual(['01', '02', '03']);
      }
    }
    for (const [label, href] of expected) {
      expect(container.querySelector('footer a[href="' + href + '"]')?.textContent?.trim()).toBe(label);
    }
  });

  it('supports SiteNavbar mobile menu toggle', async () => {
    renderHome('/');
    await flush();

    const toggleBtn = container.querySelector('header button[aria-label="Open menu"]') as HTMLButtonElement | null;
    expect(toggleBtn).toBeTruthy();
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('false');
    act(() => {
      toggleBtn?.click();
    });
    await flush();
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('true');
  });

  it('shows the Profiles link in SiteNavbar when authenticated', async () => {
    vi.spyOn(ApiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/api/auth/get-session') {
        return { user: { id: 'u-1', name: 'Ananya Rao', email: 'ananya@example.com' }, session: { id: 's-1' } };
      }
      if (url === '/api/v1/templates') {
        return [];
      }
      return null;
    });
    renderHome('/');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    const headerLinks = Array.from(container.querySelectorAll('header a')).map((a) => a.getAttribute('href'));
    expect(headerLinks).toContain('/dashboard');
    expect(container.querySelector('header a[href="/dashboard"]')?.textContent?.trim()).toBe('Profiles');
  });

  it('filters card collections by material and restores both collections', () => {
    renderHome('/');
    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Card Collections"] [role="tab"]',
    ));
    expect(tabs.map(tab => tab.textContent)).toEqual(['All Finishes', 'PVC Collection', 'Metal Collection']);
    for (const selected of [1, 2, 0]) {
      act(() => tabs[selected].click());
      expect(tabs.filter(tab => tab.getAttribute('aria-selected') === 'true')).toEqual([tabs[selected]]);
      expect(Boolean(container.querySelector('#pvc-collection a[href="/shop?material=pvc"]'))).toBe(selected !== 2);
      expect(Boolean(container.querySelector('#metal-collection a[href="/shop?material=metal"]'))).toBe(selected !== 1);
    }
  });
});
