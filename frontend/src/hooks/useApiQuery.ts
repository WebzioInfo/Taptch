import { useQuery, type UseQueryOptions, type QueryKey } from '@tanstack/react-query';

/**
 * Shared API query wrapper enforcing explicit loading/error/data states
 * without silent fallback or mock data substitution.
 */
export function useApiQuery<TData = unknown, TError = Error>(
  queryKey: QueryKey,
  queryFn: () => Promise<TData>,
  options?: Omit<UseQueryOptions<TData, TError, TData, QueryKey>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<TData, TError, TData, QueryKey>({
    queryKey,
    queryFn,
    retry: false,
    ...options,
  });
}
