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

    const text = container.textContent || '';
    expect(text).toContain('NFC cards, made in India.');
    expect(text).toContain('Paper has your name.');
    expect(text).toContain('Faster than finding a pen.');
    expect(text).toContain('A printed card can’t be edited.');
    expect(text).toContain('Small things that quietly do the work.');
    expect(text).toContain('Pick the face people meet first.');
    expect(text).toContain('Dark Premium');
    expect(text).toContain('Matte. Minimal. Memorable.');
    expect(text).toContain('Pick a plan. Pay by the year.');
    expect(text).toContain('₹1,499');
    expect(text).toContain('₹2,999');
    expect(text).toContain('Asked before you could.');
    expect(text).toContain('Your next hello deserves better than a paper rectangle.');

    // Removed sections must not appear
    expect(text).not.toContain('chai-tapri deals');
    expect(text).not.toContain('Same card. Different you.');
    expect(text).not.toContain('Fifty people. One look.');
    const headerText = container.querySelector('header')?.textContent || '';
    expect(headerText).not.toContain('Profile Templates');
    expect(headerText).not.toContain('Order NFC Card');

    const links = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(links).toContain('/nfc-cards');
    expect(links).toContain('/templates');
    expect(links).toContain('/pricing');
    expect(links).toContain('/login');
    expect(links).toContain('/register');
    expect(links).toContain('/support');
  });

  it('shows the same public links in desktop, mobile and footer navigation', async () => {
    renderHome('/');
    await flush();
    const expected = [
      ['Shop Cards', '/nfc-cards'],
      ['Benefits', '/benefits'],
      ['Plans', '/pricing'],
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

  it('shows Dashboard link in SiteNavbar when authenticated', async () => {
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
  });

  it('supports Handshake step switching, Templates filtering, and FAQ accordion', async () => {
    renderHome('/');
    await flush();

    // Handshake sticky structure & step 3 -> Saved to contacts
    const handshakeEl = container.querySelector('#handshake');
    expect(handshakeEl?.className).not.toContain('overflow-hidden');
    const phoneCol = handshakeEl?.querySelector('.phone-col');
    expect(phoneCol?.className).toContain('sticky');
    expect(phoneCol?.className).toContain('self-start');

    const step3Btn = Array.from(container.querySelectorAll('#handshake button')).find((b) =>
      b.textContent?.includes('Keep'),
    );
    expect(step3Btn).toBeTruthy();
    act(() => {
      (step3Btn as HTMLButtonElement).click();
    });
    await flush();
    expect(container.textContent).toContain('Saved to contacts');

    // Templates filter -> Professional
    const profBtn = Array.from(container.querySelectorAll('#templates button')).find(
      (b) => b.textContent?.trim() === 'Professional',
    );
    expect(profBtn).toBeTruthy();
    act(() => {
      (profBtn as HTMLButtonElement).click();
    });
    await flush();
    expect(container.textContent).toContain('Dark Premium');

    // Pricing accessible carousel, tabs, counter & arrow buttons
    const pricingRegion = container.querySelector('#pricing [role="region"][aria-label="Pricing plans"]');
    expect(pricingRegion).toBeTruthy();
    const planGroups = container.querySelectorAll('#pricing [role="group"]');
    expect(planGroups).toHaveLength(4);
    expect(planGroups[0].getAttribute('aria-label')).toBe('Plan 1 of 4');
    expect(container.querySelector('#pricing [role="tablist"][aria-label="Pricing plan selector"]')).toBeTruthy();
    expect(container.textContent).toContain('01 / 04');
    const prevPlanBtn = container.querySelector('#pricing button[aria-label="Previous plan"]') as HTMLButtonElement | null;
    const nextPlanBtn = container.querySelector('#pricing button[aria-label="Next plan"]') as HTMLButtonElement | null;
    expect(prevPlanBtn?.disabled).toBe(true);
    expect(nextPlanBtn?.disabled).toBe(false);

    // Templates accessible carousel
    expect(container.querySelector('#templates [role="region"][aria-label="Profile templates"]')).toBeTruthy();

    // FAQ toggle
    const faqButtons = Array.from(container.querySelectorAll('#faq button'));
    expect(faqButtons).toHaveLength(8);
    expect(faqButtons[0].getAttribute('aria-expanded')).toBe('false');
    act(() => {
      (faqButtons[0] as HTMLButtonElement).click();
    });
    await flush();
    expect(faqButtons[0].getAttribute('aria-expanded')).toBe('true');
  });
});
