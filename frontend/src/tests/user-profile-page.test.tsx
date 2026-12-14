import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppLayout } from '../layouts/AppLayout';
import { SiteNavbar } from '../components/landing/SiteNavbar';
import { ProfileDropdown } from '../components/common/ProfileDropdown';

vi.mock('../lib/auth/client', async () => {
  const actual = await vi.importActual<typeof import('../lib/auth/client')>('../lib/auth/client');
  return {
    ...actual,
    useSession: () => ({
      data: {
        user: {
          id: 'user_1',
          name: 'Alex Morgan',
          email: 'alex@taptch.com',
          image: 'https://res.cloudinary.com/demo/image/upload/v1/taptch/profiles/user_1.webp',
          systemRole: 'user',
          accountType: 'personal',
        },
        session: { token: 'tok', expiresAt: '2026-12-31T00:00:00.000Z' },
      },
      isPending: false,
    }),
    performCompleteLogout: vi.fn(),
  };
});

vi.mock('../components/auth/ProtectedRoute', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('../components/pwa/PwaInstallPrompt', () => ({
  PwaInstallPrompt: () => null,
}));

describe('User Profile Dropdown & Navbar Integration', () => {
  it('AppLayout does not add Profile to the sidebar navigation and renders account dropdown trigger with avatar', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<div>Dashboard Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).not.toContain('href="/profile"');
    expect(html).toContain('aria-label="Account details"');
    expect(html).toContain('aria-label="Open account menu"');
    expect(html).toContain('https://res.cloudinary.com/demo/image/upload/v1/taptch/profiles/user_1.webp');
  });

  it('SiteNavbar keeps Desktop Dashboard link and uses ProfileDropdown on desktop and mobile', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/']}>
          <SiteNavbar />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('href="/dashboard"');
    expect(html).toContain('aria-label="Profile menu"');
    expect(html).toContain('aria-label="Open profile menu"');
    expect(html).toContain('https://res.cloudinary.com/demo/image/upload/v1/taptch/profiles/user_1.webp');
  });

  it('ProfileDropdown renders user avatar trigger with accessible label', () => {
    const html = renderToString(
      <MemoryRouter>
        <ProfileDropdown
          user={{
            name: 'Alex Morgan',
            email: 'alex@taptch.com',
            image: null,
          }}
          onLogout={vi.fn()}
          showDashboardItem
          profileLabel="Go to Profile"
          triggerAriaLabel="User account menu"
        />
      </MemoryRouter>,
    );

    expect(html).toContain('aria-label="User account menu"');
    expect(html).toContain('AM');
  });
});
