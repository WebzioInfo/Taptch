import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  formatJoinedIst,
  formatProfileStatus,
  formatRoleLabel,
  isProtectedAdminRole,
  isUserBlocked,
} from '../pages/admin/users/userHelpers';
import { AdminUsersPage } from '../pages/admin/AdminUsersPage';

vi.mock('../lib/auth/client', () => ({
  useSession: () => ({
    data: { user: { id: 'adm_self', name: 'Super Admin', email: 'sa@taptch.com', systemRole: 'super_admin' } },
    isPending: false,
  }),
}));

vi.mock('../hooks/useAdminPermissions', () => ({
  useAdminPermissions: () => ({
    role: 'super_admin',
    permissions: ['users.view', 'users.suspend'],
    can: () => true,
    isLoading: false,
  }),
}));

describe('AdminUsersPage helpers and UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('formats Joined date in IST as dd MMM yyyy', () => {
    // 2026-12-01T20:00:00.000Z is 2026-12-02 01:30:00 IST
    expect(formatJoinedIst('2026-12-01T20:00:00.000Z')).toBe('2 Dec 2026');
    expect(formatJoinedIst(null)).toBe('—');
  });

  it('identifies protected admin roles and blocked statuses', () => {
    expect(isProtectedAdminRole('super_admin')).toBe(true);
    expect(isProtectedAdminRole('admin')).toBe(true);
    expect(isProtectedAdminRole('support_admin')).toBe(true);
    expect(isProtectedAdminRole('staff')).toBe(false);
    expect(isProtectedAdminRole('user')).toBe(false);

    expect(isUserBlocked('suspended')).toBe(true);
    expect(isUserBlocked('deactivated')).toBe(true);
    expect(isUserBlocked('active')).toBe(false);

    expect(formatRoleLabel('support_admin')).toBe('Support Admin');
    expect(formatProfileStatus('PUBLISHED').label).toBe('Published');
    expect(formatProfileStatus('SUSPENDED').label).toBe('Suspended');
    expect(formatProfileStatus('DRAFT').label).toBe('Draft');
  });

  it('renders white/black Users table with pills, IST dates, and disables Block for self & admins', () => {
    const qc = new QueryClient();
    qc.setQueryData(['admin-users', '', 'ALL', 'ALL', 'ALL', 1], {
      items: [
        {
          id: 'adm_self',
          name: 'Self Admin',
          email: 'sa@taptch.com',
          phoneNumber: null,
          systemRole: 'super_admin',
          accountType: 'personal',
          status: 'active',
          emailVerified: true,
          createdAt: '2026-12-01T20:00:00.000Z',
        },
        {
          id: 'u_biz',
          name: 'Acme Corp',
          email: 'acme@example.com',
          phoneNumber: '+919876543210',
          systemRole: 'user',
          accountType: 'business',
          status: 'suspended',
          emailVerified: true,
          createdAt: '2026-11-15T10:00:00.000Z',
        },
      ],
      total: 2,
      page: 1,
      pageSize: 20,
    });

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/admin/users']}>
          <AdminUsersPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Refresh Users');
    expect(html).toContain('Search by name, email, or phone…');
    expect(html).toContain('All Statuses');
    expect(html).toContain('All Accounts');
    expect(html).toContain('All Roles');
    expect(html).toContain('PERSONAL');
    expect(html).toContain('BUSINESS');
    expect(html).toContain('Active');
    expect(html).toContain('Blocked');
    expect(html).toContain('2 Dec 2026');
    expect(html).toContain('Unblock');
    expect(html).toContain('You cannot block your own account.');
    expect(html).not.toContain('#FF6A00');
  });
});
