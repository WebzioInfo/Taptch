import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminCouponsPage } from '../pages/admin/AdminCouponsPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { ApiClient } from '../services/api';

vi.mock('../services/api', () => ({
  ApiClient: {
    get: vi.fn(),
    post: vi.fn(),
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

describe('Coupon Admin & Checkout UI', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    vi.mocked(ApiClient.get).mockResolvedValue([]);
  });

  it.each([true, false])('checks Create Coupon visibility with management permission %s', (allowed) => {
    queryClient.setQueryData(['admin', 'rbac', 'me'], {
      role: 'admin',
      permissions: allowed ? ['products.manage'] : [],
    });
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/admin/coupons']}>
          <AdminCouponsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Coupon Management');
    expect(html.includes('Create Coupon')).toBe(allowed);
  });

  it('renders CheckoutPage with Promo / Coupon Code input and Apply button', () => {
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/checkout?productId=prod_pvc_black']}>
          <CheckoutPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Promo / Coupon Code');
    expect(html).toContain('Apply');
  });
});
