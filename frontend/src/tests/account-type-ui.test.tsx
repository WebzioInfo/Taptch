import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DashboardPage } from '../pages/DashboardPage';
import { BuilderPage } from '../pages/BuilderPage';
import { AdminUsersPage } from '../pages/admin/AdminUsersPage';

describe('Account Type UI Integration (Personal, Business & Admin)', () => {
  let qc: QueryClient;

  beforeEach(() => {
    qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  it('DashboardPage renders Business Account context for business users and Personal Account for personal users', () => {
    qc.setQueryData(['auth', 'session'], {
      user: {
        id: 'u_biz',
        email: 'shareefblr@gmail.com',
        name: 'ESSAR ENTERPRISES',
        systemRole: 'user',
        accountType: 'business',
      },
      session: { token: 't', expiresAt: '2099-01-01' },
    });
    qc.setQueryData(['profiles', 'my'], []);

    const bizHtml = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(bizHtml).toContain('Business Account');
    expect(bizHtml).toContain('Create New Business Profile');

    qc.setQueryData(['auth', 'session'], {
      user: {
        id: 'u_pers',
        email: 'alex@example.com',
        name: 'Alex Morgan',
        systemRole: 'user',
        accountType: 'personal',
      },
      session: { token: 't', expiresAt: '2099-01-01' },
    });

    const persHtml = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(persHtml).toContain('Personal Account');
    expect(persHtml).toContain('Create New Profile');
  });

  it('BuilderPage renders Business Profile creation form for Business accounts and Personal form for Personal accounts', () => {
    qc.setQueryData(['auth', 'session'], {
      user: {
        id: 'u_biz',
        email: 'shareefblr@gmail.com',
        name: 'ESSAR ENTERPRISES',
        systemRole: 'user',
        accountType: 'business',
      },
      session: { token: 't', expiresAt: '2099-01-01' },
    });
    qc.setQueryData(['profiles', 'my'], []);

    const bizBuilderHtml = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/builder/new']}>
          <Routes>
            <Route path="/builder/:id" element={<BuilderPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(bizBuilderHtml).toContain('Business / Company Name *');
    expect(bizBuilderHtml).toContain('5. Products &amp; Menu');
    expect(bizBuilderHtml).not.toContain('Education (Optional)');

    qc.setQueryData(['auth', 'session'], {
      user: {
        id: 'u_pers',
        email: 'alex@example.com',
        name: 'Alex Morgan',
        systemRole: 'user',
        accountType: 'personal',
      },
      session: { token: 't', expiresAt: '2099-01-01' },
    });

    const persBuilderHtml = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/builder/new']}>
          <Routes>
            <Route path="/builder/:id" element={<BuilderPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(persBuilderHtml).toContain('Full Display Name *');
    expect(persBuilderHtml).toContain('Education (Optional)');
    expect(persBuilderHtml).not.toContain('5. Products &amp; Menu');
  });

  it('AdminUsersPage renders Account Type column, BUSINESS/PERSONAL badges, and accountType filter', () => {
    qc.setQueryData(['auth', 'session'], {
      user: { id: 'adm_1', email: 'admin@taptch.com', name: 'Admin', systemRole: 'super_admin' },
      session: { token: 't', expiresAt: '2099-01-01' },
    });
    qc.setQueryData(['admin-users', '', 'ALL', 'ALL', 'ALL', 1], {
      items: [
        {
          id: 'u1',
          name: 'ESSAR ENTERPRISES',
          email: 'shareefblr@gmail.com',
          phoneNumber: null,
          systemRole: 'user',
          accountType: 'business',
          status: 'active',
          emailVerified: true,
          createdAt: '2026-11-28T00:00:00.000Z',
        },
        {
          id: 'u2',
          name: 'Mohammed Sanoof',
          email: 'sanoof.works@gmail.com',
          phoneNumber: null,
          systemRole: 'user',
          accountType: 'personal',
          status: 'active',
          emailVerified: true,
          createdAt: '2026-11-28T00:00:00.000Z',
        },
      ],
      total: 2,
      page: 1,
      pageSize: 20,
    });

    const adminHtml = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/admin/users']}>
          <AdminUsersPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(adminHtml).toContain('Account Type');
    expect(adminHtml).toContain('BUSINESS');
    expect(adminHtml).toContain('PERSONAL');
    expect(adminHtml).toContain('All Accounts');
    expect(adminHtml).toContain('Personal Accounts');
    expect(adminHtml).toContain('Business Accounts');
  });
});
