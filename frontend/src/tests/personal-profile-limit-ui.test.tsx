import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DashboardPage } from '../pages/DashboardPage';
import { ENFORCE_PLAN_PROFILE_LIMITS, PERSONAL_PROFILE_LIMIT } from '../config/profileLimits';

const mockUseSession = vi.fn();

vi.mock('../lib/auth/client', () => ({
  useSession: () => mockUseSession(),
}));

describe('DashboardPage personal profile limit (temporary 3-profile cap)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    expect(ENFORCE_PLAN_PROFILE_LIMITS).toBe(false);
    expect(PERSONAL_PROFILE_LIMIT).toBe(3);
  });

  it('shows New profile button and 1 / 3 counter at 1 personal profile (no Upgrade plan)', () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'u1', name: 'Alex', email: 'alex@example.com', accountType: 'personal' } },
      isPending: false,
    });
    const qc = new QueryClient();
    qc.setQueryData(
      ['profiles', 'my'],
      [{ id: 'p1', slug: 'alex-1', displayName: 'Alex One', status: 'PUBLISHED', isActive: true }],
    );

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    ).replace(/<!-- -->/g, '');

    expect(html).toContain('New profile');
    expect(html).toContain('1 / 3');
    expect(html).not.toContain('Upgrade plan');
    expect(html).not.toContain('href="/pricing"');
  });

  it('shows disabled Profile limit reached (3/3) at 3 personal profiles with no Upgrade link', () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'u1', name: 'Alex', email: 'alex@example.com', accountType: 'personal' } },
      isPending: false,
    });
    const qc = new QueryClient();
    qc.setQueryData(
      ['profiles', 'my'],
      [
        { id: 'p1', slug: 'alex-1', displayName: 'Alex 1', status: 'PUBLISHED', isActive: true },
        { id: 'p2', slug: 'alex-2', displayName: 'Alex 2', status: 'PUBLISHED', isActive: false },
        { id: 'p3', slug: 'alex-3', displayName: 'Alex 3', status: 'DRAFT', isActive: false },
      ],
    );

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    ).replace(/<!-- -->/g, '');

    expect(html).toContain('Profile limit reached (3/3)');
    expect(html).not.toContain('Upgrade plan');
    expect(html).not.toContain('href="/pricing"');
  });
});
