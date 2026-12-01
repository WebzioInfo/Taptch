import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '../services/api';
import {
  type CardDesign,
  type VariantTheme,
  CHECKOUT_DRAFT_KEY,
  loadCardDesignDraft,
  normalizeLegacySimpleDraft,
  parseLegacyQueryToCardDesign,
  parseOrderSnapshotToCardDesign,
  resolveVariantTheme,
} from '../types/cardDesign';

export interface UseCardDesignInput {
  draftId?: string | null;
  orderItem?: any;
  order?: any;
  searchParams?: URLSearchParams | null;
  variantOverride?: Partial<VariantTheme> | null;
  enableRemoteLookup?: boolean;
}

export interface UseCardDesignResult {
  design: CardDesign | null;
  variantTheme: VariantTheme | null;
  isLoading: boolean;
  error: string | null;
}

export function resolveCardDesignSync({
  draftId,
  orderItem,
  order,
  searchParams,
  remoteDesign,
  variantOverride,
}: UseCardDesignInput & { remoteDesign?: any }): {
  design: CardDesign | null;
  variantTheme: VariantTheme | null;
} {
  let design: CardDesign | null = null;

  // 1. Persisted order item / order snapshot (post-order screens never read mutable drafts)
  if (orderItem || order) {
    const item = orderItem || order?.items?.[0] || order;
    design = parseOrderSnapshotToCardDesign(item);
  }

  // 2. Local draft by draftId (survives refresh, new tab, and guest->login redirect)
  if (!design && draftId) {
    design = loadCardDesignDraft(draftId);
  }

  // 3. Remote design/draft fetched by draftId
  if (!design && remoteDesign) {
    design = normalizeLegacySimpleDraft(remoteDesign);
  }

  // 4. Legacy long query params fallback (?productId=...&style=...&name=...)
  if (!design && searchParams) {
    design = parseLegacyQueryToCardDesign(searchParams);
  }

  // 5. Legacy single checkout draft in localStorage (only if no explicit draftId was requested)
  if (!design && !draftId && typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(CHECKOUT_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const urlProd = searchParams?.get('productId');
        if (!urlProd || !parsed?.productId || parsed.productId === urlProd) {
          design = normalizeLegacySimpleDraft(parsed);
        }
      }
    } catch {
      // Ignore corrupt draft
    }
  }

  if (!design) {
    return { design: null, variantTheme: null };
  }

  const variantTheme = resolveVariantTheme({
    productId: design.productId,
    variantId: design.variantId,
    material: design.material,
    surface: design.surface,
    themeConfig: variantOverride,
  });

  return { design, variantTheme };
}

export function useCardDesign({
  draftId,
  orderItem,
  order,
  searchParams,
  variantOverride,
  enableRemoteLookup = true,
}: UseCardDesignInput): UseCardDesignResult {
  const localDraft = useMemo(() => (draftId ? loadCardDesignDraft(draftId) : null), [draftId]);
  const hasOrderSource = Boolean(orderItem || order);

  const shouldFetchRemote =
    enableRemoteLookup &&
    !hasOrderSource &&
    Boolean(draftId) &&
    draftId !== 'draft' &&
    !localDraft;

  const { data: remoteDesign, isLoading } = useQuery<any>({
    queryKey: ['card-design', draftId],
    queryFn: () => ApiClient.get<any>(`/api/v1/designs/${encodeURIComponent(draftId!)}`),
    enabled: shouldFetchRemote,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const resolved = useMemo(
    () =>
      resolveCardDesignSync({
        draftId,
        orderItem,
        order,
        searchParams,
        remoteDesign,
        variantOverride,
      }),
    [draftId, orderItem, order, searchParams, remoteDesign, variantOverride],
  );

  if (shouldFetchRemote && isLoading) {
    return { design: null, variantTheme: null, isLoading: true, error: null };
  }

  if (!resolved.design || !resolved.variantTheme) {
    return {
      design: null,
      variantTheme: null,
      isLoading: false,
      error: 'Design not found. Back to Studio',
    };
  }

  return {
    design: resolved.design,
    variantTheme: resolved.variantTheme,
    isLoading: false,
    error: null,
  };
}
