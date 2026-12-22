import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminTaxPage } from '../pages/admin/AdminTaxPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { ApiClient } from '../services/api';

vi.mock('../services/api', () => ({
  ApiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../lib/auth/client', () => ({
  useSession: () => ({
    data: {
      user: {
        id: 'usr_test_1',
        name: 'Admin User',
        email: 'admin@taptch.com',
        systemRole: 'super_admin',
      },
    },
    isLoading: false,
  }),
  performCompleteLogout: vi.fn(),
}));

describe('AdminTaxPage & Checkout Pricing Loading States', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    vi.mocked(ApiClient.get).mockResolvedValue([]);
    queryClient.setQueryData(['admin-tax-settings'], { gstEnabled: false });
  });

  it.each([true, false])('checks Reset to Defaults visibility with management permission %s', (allowed) => {
    queryClient.setQueryData(['admin', 'rbac', 'me'], {
      role: 'admin',
      permissions: allowed ? ['settings.manage'] : [],
    });
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/admin/tax']}>
          <AdminTaxPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Tax &amp; GST Settings');
    expect(html.includes('Reset to Defaults')).toBe(allowed);
  });

  it('renders loading skeletons on CheckoutPage while pricing is loading and never shows fallback ₹1,499', () => {
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/checkout?productId=prod_pvc_black']}>
          <CheckoutPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('animate-pulse');
    expect(html).not.toContain('₹1,499');
    expect(html).not.toContain('GST (18%)');
  });
});
