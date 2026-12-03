import React, { memo, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { useAdminPermissions } from '../../hooks/useAdminPermissions';
import { Modal } from '../../components/ui/modal';
import { CARD_STATUS_LABELS, normalizeCardStatus } from '../../lib/card-status';
import { resolveAdminCardUrl } from '../../lib/card-url';
import { BulkIssueModal } from './cards/BulkIssueModal';
import { CardDetailModal } from './cards/CardDetailModal';
import { IssueCardModal } from './cards/IssueCardModal';
import { QrPreviewModal } from './cards/QrPreviewModal';
import type { AdminCardRow } from './cards/types';
import { useAdminProducts, useDebouncedValue } from './cards/useAdminCardLookups';

const STATUS_PILL_STYLES: Record<string, string> = {
  ACTIVE: 'bg-[#dcfce7] text-[#166534]',
  ASSIGNED: 'bg-[#dcfce7] text-[#166534]',
  UNASSIGNED: 'bg-[#f3f4f5] text-[#5f5e61]',
  NO_ACTIVE_PROFILE: 'bg-[#f3f4f5] text-[#5f5e61]',
  SUSPENDED: 'bg-[#fee2e2] text-[#991b1b]',
  LOST: 'bg-[#fef3c7] text-[#92400e]',
};

function formatShortDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

interface CardTableRowProps {
  card: AdminCardRow;
  isCopied: boolean;
  onSelect: (card: AdminCardRow) => void;
  onCopyUrl: (e: React.MouseEvent, card: AdminCardRow) => void;
  onOpenQr: (e: React.MouseEvent, card: AdminCardRow) => void;
}

const CardTableRow = memo(function CardTableRow({
  card,
  isCopied,
  onSelect,
  onCopyUrl,
  onOpenQr,
}: CardTableRowProps) {
  const status = normalizeCardStatus(card.status);
  const isPersonalAccount =
    !card.organizationId &&
    (card.ownerAccountType || 'personal').toLowerCase() !== 'business';
  const ownerUrlCode = card.ownerNfcUrlCode || card.ownerPersonalNfcToken;
  const activeProfile = card.ownerActiveProfile || null;

  return (
    <tr
      onClick={() => onSelect(card)}
      className="cursor-pointer transition-colors hover:bg-[#f7f7f5]"
    >
      <td className="py-4 px-4">
        <div className="font-mono text-xs font-medium text-[#111111]">
          {card.cardCode || card.id.slice(0, 12)}
        </div>
        <div className="mt-0.5 font-mono text-[11px] text-[#77777b]">{card.material}</div>
      </td>
      <td className="py-4 px-4">
        <div className="text-xs font-medium text-[#111111]">{card.productName || '—'}</div>
        {card.variantName && (
          <div className="mt-0.5 text-[11px] text-[#77777b]">{card.variantName}</div>
        )}
      </td>
      <td className="py-4 px-4">
        {isPersonalAccount ? (
          activeProfile ? (
            <div>
              <div className="text-xs font-medium text-[#111111]">
                {activeProfile.name || 'Unnamed profile'}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#5f5e61]">
                /{activeProfile.slug}
              </div>
            </div>
          ) : (
            <span className="text-xs text-[#77777b]">None</span>
          )
        ) : card.profileId ? (
          <div>
            <div className="text-xs font-medium text-[#111111]">
              {card.profileName || 'Unnamed profile'}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-[#5f5e61]">/{card.profileSlug}</div>
          </div>
        ) : (
          <span className="text-xs text-[#77777b]">Unassigned</span>
        )}
      </td>
      <td className="py-4 px-4">
        <div className="text-xs font-medium text-[#111111]">{card.ownerName || '—'}</div>
        <div className="mt-0.5 max-w-[180px] truncate font-mono text-[11px] text-[#5f5e61]">
          {card.ownerEmail || '—'}
        </div>
        {isPersonalAccount && ownerUrlCode && (
          <div className="mt-0.5 font-mono text-[11px] text-[#111111]">
            Owner URL: /{ownerUrlCode}
          </div>
        )}
      </td>
      <td className="py-4 px-4 font-mono text-xs text-[#5f5e61]">
        {card.orderNumber || card.orderId || '—'}
      </td>
      <td className="py-4 px-4">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
            STATUS_PILL_STYLES[status] || 'bg-[#f3f4f5] text-[#5f5e61]'
          }`}
        >
          {CARD_STATUS_LABELS[status] || status}
        </span>
      </td>
      <td className="py-4 px-4 font-mono text-xs text-[#111111]">{card.tapCount ?? 0}</td>
      <td className="py-4 px-4 font-mono text-xs text-[#5f5e61]">
        {formatShortDate(card.lastTappedAt)}
      </td>
      <td className="py-4 px-4 text-right">
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={(e) => onCopyUrl(e, card)}
            title="Copy NFC URL"
            aria-label={`Copy URL for ${card.cardCode || card.id}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111] transition-colors hover:bg-[#e8e8ea]"
          >
            {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={(e) => onOpenQr(e, card)}
            title="Show QR Code"
            aria-label={`Show QR code for ${card.cardCode || card.id}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111] transition-colors hover:bg-[#e8e8ea]"
          >
            <QrCode className="h-3.5 w-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
});

export function AdminCardsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { can } = useAdminPermissions();
  const canManage = can('cards.manage');

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  const statusFilter = searchParams.get('status') || 'ALL';
  const productFilter = searchParams.get('productId') || 'ALL';
  const assignedFilter = searchParams.get('assigned') || 'ALL';
  const orderIdFilter = searchParams.get('orderId') || '';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedCard, setSelectedCard] = useState<AdminCardRow | null>(null);
  const [qrModalCard, setQrModalCard] = useState<AdminCardRow | null>(null);
  const [issueOpen, setIssueOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const updateFilterParam = useCallback(
    (updates: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(updates).forEach(([key, value]) => {
            if (!value || value === 'ALL') {
              next.delete(key);
            } else {
              next.set(key, value);
            }
          });
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    const currentQ = searchParams.get('q') || '';
    if (debouncedSearch !== currentQ) {
      updateFilterParam({ q: debouncedSearch || null, page: null });
    }
  }, [debouncedSearch, searchParams, updateFilterParam]);

  const productsQuery = useAdminProducts();

  const cardsQuery = useQuery<{ items: AdminCardRow[]; total: number; pageSize: number }>({
    queryKey: [
      'admin-cards',
      debouncedSearch,
      statusFilter,
      productFilter,
      assignedFilter,
      orderIdFilter,
      page,
    ],
    queryFn: () => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('q', debouncedSearch);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (productFilter !== 'ALL') params.set('productId', productFilter);
      if (assignedFilter !== 'ALL') params.set('assigned', assignedFilter);
      if (orderIdFilter.trim()) params.set('orderId', orderIdFilter.trim());
      params.set('page', String(page));
      return ApiClient.get(`/api/v1/admin/cards?${params.toString()}`);
    },
  });

  const invalidateCards = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['admin-cards'] });
    queryClient.invalidateQueries({ queryKey: ['admin-card-detail'] });
    queryClient.invalidateQueries({ queryKey: ['my-nfc-cards'] });
    queryClient.invalidateQueries({ queryKey: ['user-cards'] });
  }, [queryClient]);

  const handleCopyUrl = useCallback(async (e: React.MouseEvent, card: AdminCardRow) => {
    e.stopPropagation();
    const url = resolveAdminCardUrl(card);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(card.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  }, []);

  const handleOpenQr = useCallback((e: React.MouseEvent, card: AdminCardRow) => {
    e.stopPropagation();
    setQrModalCard(card);
  }, []);

  const handleClearFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const items = cardsQuery.data?.items || [];
  const total = cardsQuery.data?.total ?? 0;
  const pageSize = cardsQuery.data?.pageSize ?? 20;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    statusFilter !== 'ALL' ||
    productFilter !== 'ALL' ||
    assignedFilter !== 'ALL' ||
    Boolean(orderIdFilter.trim());

  const products = productsQuery.data?.items || [];

  return (
    <div className="min-h-screen bg-[#f7f7f5] pb-24 md:pb-12">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
        {/* Editorial Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#111111] sm:text-3xl">
              NFC Cards
            </h1>
            <p className="mt-1 text-sm text-[#5f5e61]">
              Issue physical NFC cards, inspect tap activity, and manage profile assignments.
            </p>
          </div>

          <div className="hidden items-center gap-2.5 md:flex">
            <button
              type="button"
              onClick={() => cardsQuery.refetch()}
              disabled={cardsQuery.isFetching}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#ececef] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${cardsQuery.isFetching ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => setBulkOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#ececef]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Bulk Issue
                </button>
                <button
                  type="button"
                  onClick={() => setIssueOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-4 text-xs font-medium text-white transition-colors hover:bg-[#2a2a2d]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Issue Card
                </button>
              </>
            )}
          </div>
        </header>

        {/* Filter Bar */}
        <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77777b]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search card code, owner, email, or URL code..."
              aria-label="Search NFC cards"
              className="h-10 w-full rounded-xl bg-white pl-10 pr-3 text-sm text-[#111111] placeholder:text-[#77777b] focus:outline-none focus:ring-1 focus:ring-[#111111]"
            />
          </div>

          {/* Mobile Filters Trigger */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-medium text-[#111111]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
              {hasActiveFilters && (
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#111111] text-[10px] text-white">
                  •
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => cardsQuery.refetch()}
              disabled={cardsQuery.isFetching}
              aria-label="Refresh cards"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#111111]"
            >
              <RefreshCw
                className={`h-4 w-4 ${cardsQuery.isFetching ? 'animate-spin' : ''}`}
              />
            </button>
          </div>

          {/* Desktop Inline Selects */}
          <div className="hidden items-center gap-2.5 md:flex">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => updateFilterParam({ status: e.target.value, page: null })}
              className="h-10 rounded-xl bg-white px-3 text-xs font-medium text-[#111111] focus:outline-none focus:ring-1 focus:ring-[#111111]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="UNASSIGNED">Unassigned</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="LOST">Lost</option>
            </select>

            <select
              aria-label="Filter by product"
              value={productFilter}
              onChange={(e) => updateFilterParam({ productId: e.target.value, page: null })}
              className="h-10 rounded-xl bg-white px-3 text-xs font-medium text-[#111111] focus:outline-none focus:ring-1 focus:ring-[#111111]"
            >
              <option value="ALL">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by assignment"
              value={assignedFilter}
              onChange={(e) => updateFilterParam({ assigned: e.target.value, page: null })}
              className="h-10 rounded-xl bg-white px-3 text-xs font-medium text-[#111111] focus:outline-none focus:ring-1 focus:ring-[#111111]"
            >
              <option value="ALL">Any Assignment</option>
              <option value="assigned">Has active profile</option>
              <option value="unassigned">No active profile</option>
            </select>

            <input
              type="text"
              aria-label="Filter by order ID"
              value={orderIdFilter}
              onChange={(e) => updateFilterParam({ orderId: e.target.value || null, page: null })}
              placeholder="Order ID..."
              className="h-10 w-36 rounded-xl bg-white px-3 font-mono text-xs text-[#111111] placeholder:text-[#77777b] focus:outline-none focus:ring-1 focus:ring-[#111111]"
            />
          </div>
        </div>

        {/* Main Content Surface */}
        <div className="mt-6 overflow-hidden rounded-2xl bg-white">
          {cardsQuery.isLoading ? (
            <div aria-live="polite" className="divide-y divide-[#ececef] p-4 sm:p-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between py-4">
                  <div className="space-y-2">
                    <div className="h-3.5 w-32 animate-pulse rounded bg-[#ececef]" />
                    <div className="h-3 w-48 animate-pulse rounded bg-[#f3f4f5]" />
                  </div>
                  <div className="h-6 w-20 animate-pulse rounded-full bg-[#f3f4f5]" />
                </div>
              ))}
            </div>
          ) : cardsQuery.isError ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center px-6 py-16 text-center"
            >
              <AlertCircle className="h-8 w-8 text-[#991b1b]" />
              <h2 className="mt-3 text-base font-semibold text-[#111111]">
                Unable to load NFC cards
              </h2>
              <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
                {cardsQuery.error instanceof Error
                  ? cardsQuery.error.message
                  : 'An unexpected error occurred while fetching cards.'}
              </p>
              <button
                type="button"
                onClick={() => cardsQuery.refetch()}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
              >
                Try again
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <CreditCard className="h-8 w-8 text-[#77777b]" />
              <h2 className="mt-3 text-base font-semibold text-[#111111]">
                {hasActiveFilters ? 'No matching NFC cards' : 'No NFC cards issued yet'}
              </h2>
              <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
                {hasActiveFilters
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Issue your first NFC card to link it to a customer and digital profile.'}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                >
                  Clear filters
                </button>
              ) : (
                canManage && (
                  <button
                    type="button"
                    onClick={() => setIssueOpen(true)}
                    className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Issue Card
                  </button>
                )
              )}
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#ececef] text-[11px] font-medium uppercase tracking-wider text-[#77777b]">
                      <th className="py-3.5 px-4">Card / Code</th>
                      <th className="py-3.5 px-4">Product</th>
                      <th className="py-3.5 px-4">Active Profile</th>
                      <th className="py-3.5 px-4">Owner &amp; URL</th>
                      <th className="py-3.5 px-4">Order</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Taps</th>
                      <th className="py-3.5 px-4">Last Tap</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ececef]">
                    {items.map((card) => (
                      <CardTableRow
                        key={card.id}
                        card={card}
                        isCopied={copiedId === card.id}
                        onSelect={setSelectedCard}
                        onCopyUrl={handleCopyUrl}
                        onOpenQr={handleOpenQr}
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked List */}
              <div className="divide-y divide-[#ececef] md:hidden">
                {items.map((card) => {
                  const status = normalizeCardStatus(card.status);
                  const isPersonalAccount =
                    !card.organizationId &&
                    (card.ownerAccountType || 'personal').toLowerCase() !== 'business';
                  const ownerUrlCode = card.ownerNfcUrlCode || card.ownerPersonalNfcToken;
                  const activeProfile = card.ownerActiveProfile || null;
                  const profileLabel = isPersonalAccount
                    ? activeProfile
                      ? `${activeProfile.name || 'Unnamed'} (/${activeProfile.slug})`
                      : 'None'
                    : card.profileSlug
                      ? `/${card.profileSlug}`
                      : 'Unassigned';

                  return (
                    <div
                      key={card.id}
                      onClick={() => setSelectedCard(card)}
                      className="cursor-pointer p-4 transition-colors active:bg-[#f7f7f5]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold text-[#111111]">
                            {card.cardCode || card.id.slice(0, 12)}
                          </div>
                          <div className="mt-0.5 text-xs text-[#5f5e61]">
                            {card.productName || 'NFC Card'} · {card.material}
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            STATUS_PILL_STYLES[status] || 'bg-[#f3f4f5] text-[#5f5e61]'
                          }`}
                        >
                          {CARD_STATUS_LABELS[status] || status}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between text-xs">
                        <div className="min-w-0 truncate text-[#5f5e61]">
                          {card.ownerName || card.ownerEmail || 'No owner'}
                        </div>
                        <div className="shrink-0 font-mono text-[#111111]">
                          {card.tapCount ?? 0} taps
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-[#f3f4f5] pt-2.5">
                        <span className="truncate font-mono text-[11px] text-[#77777b]">
                          {isPersonalAccount && ownerUrlCode ? `/${ownerUrlCode} · ` : ''}
                          {profileLabel}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => handleCopyUrl(e, card)}
                            aria-label={`Copy URL for ${card.cardCode || card.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111]"
                          >
                            {copiedId === card.id ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleOpenQr(e, card)}
                            aria-label={`Show QR code for ${card.cardCode || card.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111]"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between border-t border-[#ececef] px-4 py-3.5 text-xs text-[#5f5e61]">
                <span>
                  Page <span className="font-mono font-medium text-[#111111]">{page}</span> of{' '}
                  <span className="font-mono font-medium text-[#111111]">{totalPages}</span> (
                  {total} total)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateFilterParam({ page: String(page - 1) })}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#f3f4f5] px-3 font-medium text-[#111111] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateFilterParam({ page: String(page + 1) })}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#f3f4f5] px-3 font-medium text-[#111111] disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      {canManage && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2.5 border-t border-[#ececef] bg-white px-4 py-3 md:hidden">
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#f3f4f5] text-xs font-medium text-[#111111]"
          >
            <Upload className="h-4 w-4" />
            Bulk Issue
          </button>
          <button
            type="button"
            onClick={() => setIssueOpen(true)}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#111111] text-xs font-medium text-white"
          >
            <Plus className="h-4 w-4" />
            Issue Card
          </button>
        </div>
      )}

      {/* Mobile Filters Centered Modal */}
      <Modal
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title="Filter NFC Cards"
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="m-status" className="block text-xs font-medium text-[#111111]">
              Status
            </label>
            <select
              id="m-status"
              value={statusFilter}
              onChange={(e) => updateFilterParam({ status: e.target.value, page: null })}
              className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="UNASSIGNED">Unassigned</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="LOST">Lost</option>
            </select>
          </div>

          <div>
            <label htmlFor="m-product" className="block text-xs font-medium text-[#111111]">
              Product
            </label>
            <select
              id="m-product"
              value={productFilter}
              onChange={(e) => updateFilterParam({ productId: e.target.value, page: null })}
              className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111]"
            >
              <option value="ALL">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="m-assigned" className="block text-xs font-medium text-[#111111]">
              Assignment
            </label>
            <select
              id="m-assigned"
              value={assignedFilter}
              onChange={(e) => updateFilterParam({ assigned: e.target.value, page: null })}
              className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111]"
            >
              <option value="ALL">Any Assignment</option>
              <option value="assigned">Has active profile</option>
              <option value="unassigned">No active profile</option>
            </select>
          </div>

          <div>
            <label htmlFor="m-order" className="block text-xs font-medium text-[#111111]">
              Order ID
            </label>
            <input
              id="m-order"
              type="text"
              value={orderIdFilter}
              onChange={(e) => updateFilterParam({ orderId: e.target.value || null, page: null })}
              placeholder="Order ID..."
              className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-xs text-[#111111]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                handleClearFilters();
                setMobileFiltersOpen(false);
              }}
              className="inline-flex h-10 items-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111]"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white"
            >
              Apply
            </button>
          </div>
        </div>
      </Modal>

      {/* Modals */}
      <IssueCardModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        onIssued={() => {
          invalidateCards();
          showToast('NFC card issued.');
        }}
      />

      <BulkIssueModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onIssued={() => {
          invalidateCards();
          showToast('Bulk NFC card provisioning complete.');
        }}
      />

      <CardDetailModal
        card={selectedCard}
        canManage={canManage}
        onClose={() => setSelectedCard(null)}
        onOpenQr={(c) => setQrModalCard(c)}
        onMutated={(msg) => {
          invalidateCards();
          showToast(msg);
        }}
      />

      <QrPreviewModal card={qrModalCard} onClose={() => setQrModalCard(null)} />

      {/* Bottom-center Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#111111] px-4 py-2 text-xs font-medium text-white shadow-lg md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
