import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminShippingPage } from '../pages/admin/AdminShippingPage';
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

describe('Shipping Admin & Checkout UI', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    vi.mocked(ApiClient.get).mockResolvedValue([]);
  });

  it('renders AdminShippingPage with configuration header and Reset to Defaults action', () => {
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/admin/shipping']}>
          <AdminShippingPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Shipping &amp; Delivery');
    expect(html).toContain('Reset to Defaults');
  });

  it('renders CheckoutPage with FREE (₹0) Shipping & Delivery summary', () => {
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/checkout?productId=prod_pvc_black']}>
          <CheckoutPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Shipping &amp; Delivery');
    expect(html).toContain('FREE DELIVERY');
    expect(html).toContain('FREE (₹0)');
  });
});
