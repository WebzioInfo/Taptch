import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppLayout } from '../layouts/AppLayout';
import { NotificationBell } from '../components/notifications/NotificationBell';
import { NotificationPermissionModal } from '../components/notifications/NotificationPermissionModal';
import { NotificationsPage } from '../pages/NotificationsPage';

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
          image: null,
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

describe('Notifications UI & Bell Integration', () => {
  it('NotificationBell renders accessible notifications trigger', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <NotificationBell />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('aria-label="Notifications"');
  });

  it('AppLayout mounts NotificationBell in the authenticated dashboard shell', () => {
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

    expect(html).toContain('aria-label="Notifications"');
  });

  it('NotificationsPage renders clean notification history without settings tabs or checkboxes', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/notifications']}>
          <NotificationsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Notifications');
    expect(html).toContain('All');
    expect(html).toContain('Unread');
    expect(html).toContain('aria-label="Filter by category"');
    expect(html).not.toContain('Notification Channels');
    expect(html).not.toContain('Registered Devices');
    if (import.meta.env.DEV) {
      expect(html).toContain('Local Web Push Inspection (Dev Only)');
      expect(html).toContain('Test Device Notification');
    } else {
      expect(html).not.toContain('VAPID');
    }
  });

  it('NotificationPermissionModal mounts cleanly inside router + query context', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <NotificationPermissionModal />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(typeof html).toBe('string');
  });
});
