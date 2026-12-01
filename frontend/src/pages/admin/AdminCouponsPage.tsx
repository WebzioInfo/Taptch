import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ticket,
  Plus,
  Search,
  Pencil,
  Trash2,
  History,
  Shuffle,
  Copy,
  Check,
  X,
  AlertCircle,
  Power,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { AdminPageHeader } from '../../components/common/AdminPageHeader';
import { Button } from '../../components/ui/button';
import { StatusBadge } from '../../components/ui/status-badge';

export interface AdminCouponRow {
  id: string;
  code: string;
  description?: string | null;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  maxDiscountAmount?: number | null;
  minOrderAmount?: number | null;
  usageType: 'SINGLE_USE' | 'MULTIPLE_USE';
  usageLimit?: number | null;
  usedCount: number;
  expiresAt: string;
  isActive: boolean;
  effectiveStatus: 'ACTIVE' | 'USED' | 'EXHAUSTED' | 'EXPIRED' | 'DISABLED';
  createdAt: string;
}

interface CouponsResponse {
  coupons: AdminCouponRow[];
  stats: {
    totalCoupons: number;
    activeCoupons: number;
    totalRedemptions: number;
    singleUseRemaining: number;
    expiredOrUsed: number;
  };
}

interface RedemptionRow {
  id: string;
  orderId: string;
  orderNumber?: string | null;
  couponCode: string;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
  redeemedAt: string;
}

function toIstInputValue(iso?: string): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  return ist.toISOString().slice(0, 16);
}

function istInputToIso(localValue: string): string {
  if (!localValue) return '';
  return new Date(`${localValue}:00+05:30`).toISOString();
}

function formatIstDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function generateRandomCouponCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `TAPTCH-${suffix}`;
}

export function AdminCouponsPage() {
  const queryClient = useQueryClient();

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [usageFilter, setUsageFilter] = useState<string>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<AdminCouponRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCouponRow | null>(null);
  const [historyTarget, setHistoryTarget] = useState<AdminCouponRow | null>(null);

  // Form fields
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED_AMOUNT'>('PERCENTAGE');
  const [discountValue, setDiscountValue] = useState('20');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('');
  const [minOrderAmount, setMinOrderAmount] = useState('');
  const [usageType, setUsageType] = useState<'SINGLE_USE' | 'MULTIPLE_USE'>('MULTIPLE_USE');
  const [usageLimit, setUsageLimit] = useState('');
  const [expiresAtInput, setExpiresAtInput] = useState(() => toIstInputValue());
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading } = useQuery<CouponsResponse>({
    queryKey: ['admin-coupons', q, statusFilter, usageFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (usageFilter !== 'all') params.set('usageType', usageFilter);
      return ApiClient.get<CouponsResponse>(`/api/v1/admin/coupons?${params.toString()}`);
    },
  });

  const { data: redemptionsData, isLoading: redemptionsLoading } = useQuery<{
    coupon: AdminCouponRow;
    redemptions: RedemptionRow[];
  }>({
    queryKey: ['admin-coupon-redemptions', historyTarget?.id],
    queryFn: () =>
      ApiClient.get(`/api/v1/admin/coupons/${encodeURIComponent(historyTarget!.id)}/redemptions`),
    enabled: Boolean(historyTarget),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        code: code.trim().toUpperCase(),
        description: description.trim() || null,
        discountType,
        discountValue: Number(discountValue),
        maxDiscountAmount: maxDiscountAmount.trim() ? Number(maxDiscountAmount) : null,
        minOrderAmount: minOrderAmount.trim() ? Number(minOrderAmount) : null,
        usageType,
        usageLimit:
          usageType === 'SINGLE_USE' ? 1 : usageLimit.trim() ? Number(usageLimit) : null,
        expiresAt: istInputToIso(expiresAtInput),
        isActive,
      };
      if (editingCoupon) {
        return ApiClient.patch(`/api/v1/admin/coupons/${encodeURIComponent(editingCoupon.id)}`, payload);
      }
      return ApiClient.post('/api/v1/admin/coupons', payload);
    },
    onSuccess: () => {
      setModalOpen(false);
      setEditingCoupon(null);
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
    },
    onError: (err: any) => {
      setErrorMsg(err?.message || 'Failed to save coupon.');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, nextActive }: { id: string; nextActive: boolean }) =>
      ApiClient.patch(`/api/v1/admin/coupons/${encodeURIComponent(id)}`, { isActive: nextActive }),
    onSuccess: () => {
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
    },
    onError: (err: any) => {
      setErrorMsg(err?.message || 'Could not update coupon status.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => ApiClient.delete(`/api/v1/admin/coupons/${encodeURIComponent(id)}`),
    onSuccess: () => {
      setDeleteTarget(null);
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
    },
    onError: (err: any) => {
      setErrorMsg(err?.message || 'Could not delete coupon.');
      setDeleteTarget(null);
    },
  });

  const openCreateModal = () => {
    setEditingCoupon(null);
    setCode('');
    setDescription('');
    setDiscountType('PERCENTAGE');
    setDiscountValue('20');
    setMaxDiscountAmount('');
    setMinOrderAmount('');
    setUsageType('MULTIPLE_USE');
    setUsageLimit('');
    setExpiresAtInput(toIstInputValue());
    setIsActive(true);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (coupon: AdminCouponRow) => {
    setEditingCoupon(coupon);
    setCode(coupon.code);
    setDescription(coupon.description || '');
    setDiscountType(coupon.discountType || 'PERCENTAGE');
    setDiscountValue(String(coupon.discountValue));
    setMaxDiscountAmount(coupon.maxDiscountAmount != null ? String(coupon.maxDiscountAmount) : '');
    setMinOrderAmount(coupon.minOrderAmount != null ? String(coupon.minOrderAmount) : '');
    setUsageType(coupon.usageType);
    setUsageLimit(coupon.usageLimit != null ? String(coupon.usageLimit) : '');
    setExpiresAtInput(toIstInputValue(coupon.expiresAt));
    setIsActive(coupon.isActive);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleCopyCode = (c: string) => {
    navigator.clipboard?.writeText(c).catch(() => {});
    setCopiedCode(c);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const stats = data?.stats;
  const coupons = data?.coupons || [];

  const getStatusBadgeProps = (status: AdminCouponRow['effectiveStatus']) => {
    switch (status) {
      case 'ACTIVE':
        return { status: 'active', label: 'ACTIVE' };
      case 'USED':
        return { status: 'pending', label: 'USED' };
      case 'EXHAUSTED':
        return { status: 'warning', label: 'EXHAUSTED' };
      case 'EXPIRED':
        return { status: 'warning', label: 'EXPIRED' };
      case 'DISABLED':
      default:
        return { status: 'inactive', label: 'DISABLED' };
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Coupon Management"
        subtitle="Create, configure, and audit promotional percentage coupons and single-use codes."
        action={
          <Button onClick={openCreateModal} className="gap-2">
            <Plus className="w-4 h-4" />
            Create Coupon
          </Button>
        }
      />

      {errorMsg && !modalOpen && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="p-1 hover:opacity-70">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-xl border border-[#e1e3e4] bg-white p-4">
          <p className="text-xs text-[#5f5e61]">Total Coupons</p>
          <p className="text-2xl font-semibold text-[#000000] mt-1 tabular-nums">
            {stats?.totalCoupons ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-[#e1e3e4] bg-white p-4">
          <p className="text-xs text-[#5f5e61]">Active Now</p>
          <p className="text-2xl font-semibold text-[#1F7A4D] mt-1 tabular-nums">
            {stats?.activeCoupons ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-[#e1e3e4] bg-white p-4">
          <p className="text-xs text-[#5f5e61]">Total Redemptions</p>
          <p className="text-2xl font-semibold text-[#000000] mt-1 tabular-nums">
            {stats?.totalRedemptions ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-[#e1e3e4] bg-white p-4">
          <p className="text-xs text-[#5f5e61]">Single-Use Left</p>
          <p className="text-2xl font-semibold text-[#000000] mt-1 tabular-nums">
            {stats?.singleUseRemaining ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-[#e1e3e4] bg-white p-4 col-span-2 md:col-span-1">
          <p className="text-xs text-[#5f5e61]">Expired / Used</p>
          <p className="text-2xl font-semibold text-[#5f5e61] mt-1 tabular-nums">
            {stats?.expiredOrUsed ?? '—'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white p-4 rounded-xl border border-[#e1e3e4]">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#5f5e61] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search coupon code or description..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#e1e3e4] rounded-lg focus:outline-none focus:ring-2 focus:ring-black/10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="USED">Used (Single-Use)</option>
            <option value="EXHAUSTED">Exhausted</option>
            <option value="EXPIRED">Expired</option>
            <option value="DISABLED">Disabled</option>
          </select>
          <select
            aria-label="Filter by usage type"
            value={usageFilter}
            onChange={(e) => setUsageFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg bg-white"
          >
            <option value="all">All Usage Types</option>
            <option value="SINGLE_USE">Single-Use</option>
            <option value="MULTIPLE_USE">Multi-Use</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-[#e1e3e4] overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#5f5e61]">Loading coupons...</div>
        ) : coupons.length === 0 ? (
          <div className="p-12 text-center">
            <Ticket className="w-10 h-10 text-[#9ca3af] mx-auto mb-3" />
            <p className="text-sm font-medium text-[#000000]">No coupons found</p>
            <p className="text-xs text-[#5f5e61] mt-1">
              Create your first discount code to offer promotional checkout savings.
            </p>
            <Button onClick={openCreateModal} className="mt-4 gap-2" size="sm">
              <Plus className="w-4 h-4" />
              Create Coupon
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#f8f9fa] border-b border-[#e1e3e4] text-xs text-[#5f5e61] uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Code</th>
                  <th className="px-4 py-3 font-medium">Discount</th>
                  <th className="px-4 py-3 font-medium">Usage</th>
                  <th className="px-4 py-3 font-medium">Redemptions</th>
                  <th className="px-4 py-3 font-medium">Expires (IST)</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e1e3e4]">
                {coupons.map((coupon) => (
                  <tr key={coupon.id} className="hover:bg-[#f8f9fa]/60">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-[#000000] tracking-wide">
                          {coupon.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(coupon.code)}
                          title="Copy coupon code"
                          className="text-[#5f5e61] hover:text-[#000000] p-1"
                        >
                          {copiedCode === coupon.code ? (
                            <Check className="w-3.5 h-3.5 text-[#1F7A4D]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      {coupon.description && (
                        <p className="text-xs text-[#5f5e61] mt-0.5 line-clamp-1">
                          {coupon.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-medium text-[#000000]">
                        {coupon.discountType === 'FIXED_AMOUNT'
                          ? `₹${coupon.discountValue} OFF`
                          : `${coupon.discountValue}% OFF`}
                      </span>
                      <div className="text-[11px] text-[#5f5e61] space-x-2">
                        {coupon.maxDiscountAmount != null && (
                          <span>Max ₹{coupon.maxDiscountAmount}</span>
                        )}
                        {coupon.minOrderAmount != null && (
                          <span>Min ₹{coupon.minOrderAmount}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#000000]">
                      {coupon.usageType === 'SINGLE_USE' ? 'Single-Use' : 'Multi-Use'}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-xs">
                      {coupon.usedCount} /{' '}
                      {coupon.usageType === 'SINGLE_USE'
                        ? 1
                        : coupon.usageLimit != null
                          ? coupon.usageLimit
                          : '∞'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#5f5e61]">
                      {formatIstDateTime(coupon.expiresAt)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge {...getStatusBadgeProps(coupon.effectiveStatus)} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setHistoryTarget(coupon)}
                          title="Redemption history"
                          className="p-2 rounded-lg text-[#5f5e61] hover:text-[#000000] hover:bg-[#f3f4f5]"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(coupon)}
                          title="Edit coupon"
                          className="p-2 rounded-lg text-[#5f5e61] hover:text-[#000000] hover:bg-[#f3f4f5]"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={
                            toggleMutation.isPending ||
                            (coupon.usageType === 'SINGLE_USE' && coupon.usedCount >= 1)
                          }
                          onClick={() =>
                            toggleMutation.mutate({
                              id: coupon.id,
                              nextActive: !coupon.isActive,
                            })
                          }
                          title={coupon.isActive ? 'Disable coupon' : 'Enable coupon'}
                          className="p-2 rounded-lg text-[#5f5e61] hover:text-[#000000] hover:bg-[#f3f4f5] disabled:opacity-40"
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={coupon.usedCount > 0}
                          onClick={() => setDeleteTarget(coupon)}
                          title={
                            coupon.usedCount > 0
                              ? 'Redeemed coupons cannot be deleted'
                              : 'Delete coupon'
                          }
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#000000]">
                {editingCoupon ? `Edit Coupon · ${editingCoupon.code}` : 'Create New Coupon'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#f3f4f5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Coupon Code *
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                    placeholder="e.g. TAPTCH20"
                    className="flex-1 px-3 py-2 text-sm font-mono uppercase border border-[#e1e3e4] rounded-lg"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCode(generateRandomCouponCode())}
                    className="gap-1.5 shrink-0"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Generate
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#000000] mb-1">
                    Discount Type
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                    className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg bg-white"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_AMOUNT">Fixed Amount (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#000000] mb-1">
                    {discountType === 'PERCENTAGE' ? 'Discount % (1–100) *' : 'Discount ₹ *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={discountType === 'PERCENTAGE' ? 100 : undefined}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#000000] mb-1">
                    Usage Type *
                  </label>
                  <select
                    value={usageType}
                    onChange={(e) => setUsageType(e.target.value as any)}
                    className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg bg-white"
                  >
                    <option value="MULTIPLE_USE">Multiple Use</option>
                    <option value="SINGLE_USE">Single Use (1 redemption)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#000000] mb-1">
                    {usageType === 'SINGLE_USE' ? 'Max Uses (Locked)' : 'Usage Limit (Optional)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={usageType === 'SINGLE_USE'}
                    value={usageType === 'SINGLE_USE' ? '1' : usageLimit}
                    onChange={(e) => setUsageLimit(e.target.value)}
                    placeholder="Unlimited"
                    className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg disabled:bg-[#f3f4f5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#000000] mb-1">
                    Min Order Subtotal ₹ (Optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(e.target.value)}
                    placeholder="No minimum"
                    className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#000000] mb-1">
                    Max Discount Cap ₹ (Optional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxDiscountAmount}
                    onChange={(e) => setMaxDiscountAmount(e.target.value)}
                    placeholder="No cap"
                    className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Expiry Date & Time (Asia/Kolkata IST) *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={expiresAtInput}
                  onChange={(e) => setExpiresAtInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Description / Internal Note (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Launch 20% off campaign"
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-[#000000] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-[#e1e3e4]"
                />
                <span>Coupon is active immediately</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending
                    ? 'Saving...'
                    : editingCoupon
                      ? 'Save Changes'
                      : 'Create Coupon'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-semibold text-[#000000]">
              Delete Coupon {deleteTarget.code}?
            </h3>
            <p className="text-sm text-[#5f5e61]">
              This unredeemed coupon will be permanently removed. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete Coupon'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Redemption History Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-[#000000]">
                  Redemption History · {historyTarget.code}
                </h3>
                <p className="text-xs text-[#5f5e61]">
                  {historyTarget.usedCount} confirmed redemption(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="p-1.5 rounded-lg hover:bg-[#f3f4f5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {redemptionsLoading ? (
              <p className="text-sm text-[#5f5e61] py-6 text-center">Loading history...</p>
            ) : !redemptionsData?.redemptions?.length ? (
              <p className="text-sm text-[#5f5e61] py-6 text-center">
                No confirmed redemptions yet.
              </p>
            ) : (
              <div className="divide-y divide-[#e1e3e4] border border-[#e1e3e4] rounded-xl overflow-hidden">
                {redemptionsData.redemptions.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#000000]">
                        Order {item.orderNumber || item.orderId}
                      </p>
                      <p className="text-[#5f5e61] mt-0.5">{formatIstDateTime(item.redeemedAt)}</p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-medium text-[#1F7A4D]">-₹{item.discountAmount}</p>
                      <p className="text-[#5f5e61]">
                        ₹{item.originalAmount} → ₹{item.finalAmount}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
