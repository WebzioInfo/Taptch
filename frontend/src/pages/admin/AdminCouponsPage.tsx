import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
  Pencil,
  Plus,
  Power,
  Search,
  SlidersHorizontal,
  Ticket,
  Trash2,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { useAdminPermissions } from '../../hooks/useAdminPermissions';
import { Modal } from '../../components/ui/modal';
import { useDebouncedValue } from './cards/useAdminCardLookups';
import { DeleteCouponModal, ToggleCouponModal } from './coupons/CouponActionModals';
import { CouponFormModal } from './coupons/CouponFormModal';
import {
  deriveCouponStatus,
  formatCouponInr,
  formatIstDateTime,
} from './coupons/couponValidation';
import { RedemptionHistoryModal } from './coupons/RedemptionHistoryModal';
import type { AdminCouponRow, CouponDerivedStatus, CouponsResponse } from './coupons/types';

const STATUS_LABELS: Record<CouponDerivedStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  EXPIRED: 'Expired',
  USED_UP: 'Used up',
};

const STATUS_PILLS: Record<CouponDerivedStatus, string> = {
  ACTIVE: 'bg-[#dcfce7] text-[#166534]',
  INACTIVE: 'bg-[#f3f4f5] text-[#5f5e61]',
  EXPIRED: 'bg-[#fee2e2] text-[#991b1b]',
  USED_UP: 'bg-[#fef3c7] text-[#92400e]',
};

interface CouponTableRowProps {
  coupon: AdminCouponRow;
  canManage: boolean;
  isCopied: boolean;
  onCopy: (code: string) => void;
  onHistory: (coupon: AdminCouponRow) => void;
  onEdit: (coupon: AdminCouponRow) => void;
  onToggle: (coupon: AdminCouponRow) => void;
  onDelete: (coupon: AdminCouponRow) => void;
}

const CouponTableRow = memo(function CouponTableRow({
  coupon,
  canManage,
  isCopied,
  onCopy,
  onHistory,
  onEdit,
  onToggle,
  onDelete,
}: CouponTableRowProps) {
  const status = coupon.derivedStatus || deriveCouponStatus(coupon);
  const limitLabel =
    coupon.usageType === 'SINGLE_USE'
      ? '1'
      : coupon.usageLimit != null
        ? String(coupon.usageLimit)
        : '∞';

  return (
    <tr className="transition-colors hover:bg-[#f7f7f5]">
      <td className="py-4 px-4">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[#111111]">{coupon.code}</span>
          <button
            type="button"
            onClick={() => onCopy(coupon.code)}
            title="Copy coupon code"
            aria-label={`Copy ${coupon.code}`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#f3f4f5] text-[#5f5e61] hover:text-[#111111]"
          >
            {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          </button>
        </div>
        {coupon.description && (
          <div className="mt-0.5 max-w-[220px] truncate text-[11px] text-[#77777b]">
            {coupon.description}
          </div>
        )}
      </td>
      <td className="py-4 px-4">
        <div className="font-mono text-xs font-medium text-[#111111]">
          {coupon.discountType === 'FIXED_AMOUNT'
            ? formatCouponInr(coupon.discountValue)
            : `${coupon.discountValue}%`}
        </div>
        {(coupon.maxDiscountAmount != null || coupon.minOrderAmount != null) && (
          <div className="mt-0.5 text-[11px] text-[#77777b]">
            {coupon.maxDiscountAmount != null
              ? `Cap ${formatCouponInr(coupon.maxDiscountAmount)}`
              : ''}
            {coupon.maxDiscountAmount != null && coupon.minOrderAmount != null ? ' · ' : ''}
            {coupon.minOrderAmount != null ? `Min ${formatCouponInr(coupon.minOrderAmount)}` : ''}
          </div>
        )}
      </td>
      <td className="py-4 px-4 text-xs text-[#111111]">
        {coupon.usageType === 'SINGLE_USE' ? 'Single-Use' : 'Multi-Use'}
      </td>
      <td className="py-4 px-4 font-mono text-xs text-[#111111]">
        {coupon.usedCount} / {limitLabel}
      </td>
      <td className="py-4 px-4 font-mono text-xs text-[#5f5e61]">
        {formatIstDateTime(coupon.expiresAt)}
      </td>
      <td className="py-4 px-4">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${STATUS_PILLS[status]}`}
        >
          {STATUS_LABELS[status]}
        </span>
      </td>
      <td className="py-4 px-4 text-right">
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => onHistory(coupon)}
            title="Redemption History"
            aria-label={`View redemption history for ${coupon.code}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111] hover:bg-[#e8e8ea]"
          >
            <History className="h-3.5 w-3.5" />
          </button>
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => onEdit(coupon)}
                title="Edit Coupon"
                aria-label={`Edit ${coupon.code}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111] hover:bg-[#e8e8ea]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggle(coupon)}
                title={coupon.isActive ? 'Deactivate' : 'Activate'}
                aria-label={`${coupon.isActive ? 'Deactivate' : 'Activate'} ${coupon.code}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111] hover:bg-[#e8e8ea]"
              >
                <Power className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(coupon)}
                title="Delete Coupon"
                aria-label={`Delete ${coupon.code}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#991b1b] hover:bg-[#fee2e2]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
});

export function AdminCouponsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { can } = useAdminPermissions();
  const canManage = can('products.manage');

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  const statusFilter = searchParams.get('status') || 'ALL';
  const usageFilter = searchParams.get('usageType') || 'ALL';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<AdminCouponRow | null>(null);
  const [historyTarget, setHistoryTarget] = useState<AdminCouponRow | null>(null);
  const [toggleTarget, setToggleTarget] = useState<AdminCouponRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCouponRow | null>(null);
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

  const couponsQuery = useQuery<CouponsResponse>({
    queryKey: ['admin-coupons'],
    staleTime: 60 * 1000,
    queryFn: () => ApiClient.get<CouponsResponse>('/api/v1/admin/coupons'),
  });

  const invalidateCoupons = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
    queryClient.invalidateQueries({ queryKey: ['coupon-validate'] });
  }, [queryClient]);

  const handleCopy = useCallback(async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      // ignore
    }
  }, []);

  const allItems = couponsQuery.data?.coupons || couponsQuery.data?.items || [];

  const filteredItems = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return allItems.filter((c) => {
      const derived = c.derivedStatus || deriveCouponStatus(c);
      if (statusFilter !== 'ALL' && derived !== statusFilter) return false;
      if (usageFilter !== 'ALL' && c.usageType !== usageFilter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q)
      );
    });
  }, [allItems, debouncedSearch, statusFilter, usageFilter]);

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const pagedItems = filteredItems.slice((page - 1) * pageSize, page * pageSize);

  const rawStats = couponsQuery.data?.stats;
  const stats = {
    totalCoupons: rawStats?.totalCoupons ?? allItems.length,
    activeNow:
      rawStats?.activeCoupons ??
      rawStats?.activeNow ??
      allItems.filter((c) => (c.derivedStatus || deriveCouponStatus(c)) === 'ACTIVE').length,
    totalRedemptions:
      rawStats?.totalRedemptions ??
      allItems.reduce((acc, c) => acc + (c.usedCount || 0), 0),
    singleUseLeft:
      rawStats?.singleUseRemaining ??
      rawStats?.singleUseLeft ??
      allItems.filter(
        (c) =>
          c.usageType === 'SINGLE_USE' &&
          (c.derivedStatus || deriveCouponStatus(c)) === 'ACTIVE',
      ).length,
    expiredOrUsed:
      rawStats?.expiredOrUsed ??
      allItems.filter((c) => {
        const s = c.derivedStatus || deriveCouponStatus(c);
        return s === 'EXPIRED' || s === 'USED_UP';
      }).length,
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) || statusFilter !== 'ALL' || usageFilter !== 'ALL';

  const handleClearFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#f7f7f5] pb-24 md:pb-12">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
        {/* Editorial Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#111111] sm:text-3xl">
              Coupon Management
            </h1>
            <p className="mt-1 text-sm text-[#5f5e61]">
              Create, configure, and audit promotional percentage coupons and single-use codes.
            </p>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => {
                setEditingCoupon(null);
                setFormOpen(true);
              }}
              className="hidden h-10 items-center gap-2 rounded-lg bg-[#111111] px-4 text-xs font-medium text-white transition-colors hover:bg-[#2a2a2d] md:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Coupon
            </button>
          )}
        </header>

        {/* 5-Stat Row */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            { label: 'Total Coupons', value: stats.totalCoupons },
            { label: 'Active Now', value: stats.activeNow },
            { label: 'Total Redemptions', value: stats.totalRedemptions },
            { label: 'Single-Use Left', value: stats.singleUseLeft },
            { label: 'Expired / Used', value: stats.expiredOrUsed },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl bg-white p-4">
              <div className="text-[11px] font-medium text-[#77777b]">{stat.label}</div>
              {couponsQuery.isLoading ? (
                <div className="mt-2 h-6 w-12 animate-pulse rounded bg-[#f3f4f5]" />
              ) : (
                <div className="mt-1 font-mono text-xl font-semibold text-[#111111]">
                  {stat.value}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Filter Bar */}
        <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77777b]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search coupon code or description..."
              aria-label="Search coupons"
              className="h-10 w-full rounded-xl bg-white pl-10 pr-3 text-sm text-[#111111] placeholder:text-[#77777b] focus:outline-none focus:ring-1 focus:ring-[#111111]"
            />
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-medium text-[#111111] md:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </button>

          <div className="hidden items-center gap-2.5 md:flex">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => updateFilterParam({ status: e.target.value, page: null })}
              className="h-10 rounded-xl bg-white px-3 text-xs font-medium text-[#111111] focus:outline-none focus:ring-1 focus:ring-[#111111]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="EXPIRED">Expired</option>
              <option value="USED_UP">Used up</option>
            </select>

            <select
              aria-label="Filter by usage type"
              value={usageFilter}
              onChange={(e) => updateFilterParam({ usageType: e.target.value, page: null })}
              className="h-10 rounded-xl bg-white px-3 text-xs font-medium text-[#111111] focus:outline-none focus:ring-1 focus:ring-[#111111]"
            >
              <option value="ALL">All Usage Types</option>
              <option value="MULTIPLE_USE">Multi-Use</option>
              <option value="SINGLE_USE">Single-Use</option>
            </select>
          </div>
        </div>

        {/* Main Content Surface */}
        <div className="mt-6 overflow-hidden rounded-2xl bg-white">
          {couponsQuery.isLoading ? (
            <div aria-live="polite" className="divide-y divide-[#ececef] p-4 sm:p-6">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between py-4">
                  <div className="space-y-2">
                    <div className="h-3.5 w-32 animate-pulse rounded bg-[#ececef]" />
                    <div className="h-3 w-48 animate-pulse rounded bg-[#f3f4f5]" />
                  </div>
                  <div className="h-6 w-20 animate-pulse rounded-full bg-[#f3f4f5]" />
                </div>
              ))}
            </div>
          ) : couponsQuery.isError ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center px-6 py-16 text-center"
            >
              <AlertCircle className="h-8 w-8 text-[#991b1b]" />
              <h2 className="mt-3 text-base font-semibold text-[#111111]">
                Unable to load coupons
              </h2>
              <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
                {couponsQuery.error instanceof Error
                  ? couponsQuery.error.message
                  : 'An unexpected error occurred while fetching coupons.'}
              </p>
              <button
                type="button"
                onClick={() => couponsQuery.refetch()}
                className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
              >
                Try again
              </button>
            </div>
          ) : pagedItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <Ticket className="h-8 w-8 text-[#77777b]" />
              <h2 className="mt-3 text-base font-semibold text-[#111111]">
                {hasActiveFilters ? 'No matching coupons' : 'No coupons created yet'}
              </h2>
              <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
                {hasActiveFilters
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Create your first promotional coupon code to offer discounts at checkout.'}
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
                    onClick={() => {
                      setEditingCoupon(null);
                      setFormOpen(true);
                    }}
                    className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Create Coupon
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
                      <th className="py-3.5 px-4">Code</th>
                      <th className="py-3.5 px-4">Discount</th>
                      <th className="py-3.5 px-4">Usage</th>
                      <th className="py-3.5 px-4">Redemptions</th>
                      <th className="py-3.5 px-4">Expires (IST)</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ececef]">
                    {pagedItems.map((coupon) => (
                      <CouponTableRow
                        key={coupon.id}
                        coupon={coupon}
                        canManage={canManage}
                        isCopied={copiedCode === coupon.code}
                        onCopy={handleCopy}
                        onHistory={setHistoryTarget}
                        onEdit={(c) => {
                          setEditingCoupon(c);
                          setFormOpen(true);
                        }}
                        onToggle={setToggleTarget}
                        onDelete={setDeleteTarget}
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked List */}
              <div className="divide-y divide-[#ececef] md:hidden">
                {pagedItems.map((coupon) => {
                  const status = coupon.derivedStatus || deriveCouponStatus(coupon);
                  const limitLabel =
                    coupon.usageType === 'SINGLE_USE'
                      ? '1'
                      : coupon.usageLimit != null
                        ? String(coupon.usageLimit)
                        : '∞';
                  return (
                    <div key={coupon.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#111111]">
                            {coupon.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(coupon.code)}
                            aria-label={`Copy ${coupon.code}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded bg-[#f3f4f5] text-[#5f5e61]"
                          >
                            {copiedCode === coupon.code ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${STATUS_PILLS[status]}`}
                        >
                          {STATUS_LABELS[status]}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-[#5f5e61]">
                        <span>
                          {coupon.discountValue}% off ·{' '}
                          {coupon.usageType === 'SINGLE_USE' ? 'Single-Use' : 'Multi-Use'}
                        </span>
                        <span className="font-mono text-[#111111]">
                          {coupon.usedCount} / {limitLabel}
                        </span>
                      </div>

                      <div className="flex items-center justify-between border-t border-[#f3f4f5] pt-2">
                        <span className="font-mono text-[11px] text-[#77777b]">
                          {formatIstDateTime(coupon.expiresAt)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setHistoryTarget(coupon)}
                            aria-label={`History for ${coupon.code}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111]"
                          >
                            <History className="h-3.5 w-3.5" />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCoupon(coupon);
                                  setFormOpen(true);
                                }}
                                aria-label={`Edit ${coupon.code}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#111111]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(coupon)}
                                aria-label={`Delete ${coupon.code}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f5] text-[#991b1b]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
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
                  {filteredItems.length} total)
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

      {/* Mobile Sticky Bottom Create Coupon */}
      {canManage && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#ececef] bg-white px-4 py-3 md:hidden">
          <button
            type="button"
            onClick={() => {
              setEditingCoupon(null);
              setFormOpen(true);
            }}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#111111] text-xs font-medium text-white"
          >
            <Plus className="h-4 w-4" />
            Create Coupon
          </button>
        </div>
      )}

      {/* Mobile Filters Modal */}
      <Modal
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title="Filter Coupons"
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="m-coupon-status" className="block text-xs font-medium text-[#111111]">
              Status
            </label>
            <select
              id="m-coupon-status"
              value={statusFilter}
              onChange={(e) => updateFilterParam({ status: e.target.value, page: null })}
              className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="EXPIRED">Expired</option>
              <option value="USED_UP">Used up</option>
            </select>
          </div>

          <div>
            <label htmlFor="m-coupon-usage" className="block text-xs font-medium text-[#111111]">
              Usage Type
            </label>
            <select
              id="m-coupon-usage"
              value={usageFilter}
              onChange={(e) => updateFilterParam({ usageType: e.target.value, page: null })}
              className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111]"
            >
              <option value="ALL">All Usage Types</option>
              <option value="MULTIPLE_USE">Multi-Use</option>
              <option value="SINGLE_USE">Single-Use</option>
            </select>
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
      <CouponFormModal
        open={formOpen}
        editingCoupon={editingCoupon}
        onClose={() => setFormOpen(false)}
        onSaved={(msg) => {
          setFormOpen(false);
          invalidateCoupons();
          showToast(msg);
        }}
      />

      <RedemptionHistoryModal
        coupon={historyTarget}
        onClose={() => setHistoryTarget(null)}
      />

      <ToggleCouponModal
        coupon={toggleTarget}
        onClose={() => setToggleTarget(null)}
        onToggled={(msg) => {
          setToggleTarget(null);
          invalidateCoupons();
          showToast(msg);
        }}
      />

      <DeleteCouponModal
        coupon={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={(msg) => {
          setDeleteTarget(null);
          invalidateCoupons();
          showToast(msg);
        }}
        onSwitchToDeactivate={(c) => {
          setDeleteTarget(null);
          setToggleTarget(c);
        }}
      />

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
