import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '../../../services/api';
import type { AdminProductOption, AdminUserOption } from './types';

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

export function useAdminProducts() {
  return useQuery<{ items: AdminProductOption[] }>({
    queryKey: ['admin-products-lookup'],
    queryFn: () => ApiClient.get('/api/v1/admin/products'),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useActiveCustomers(search: string, enabled: boolean) {
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  return useQuery<{ items: AdminUserOption[] }>({
    queryKey: ['admin-active-customers', debouncedSearch],
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ status: 'active', limit: '20' });
      if (debouncedSearch) {
        params.set('q', debouncedSearch);
      }
      return ApiClient.get(`/api/v1/admin/users?${params.toString()}`, { signal });
    },
  });
}
