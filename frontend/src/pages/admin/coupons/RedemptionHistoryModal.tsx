import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, History } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import { formatCouponInr, formatIstDateTime } from './couponValidation';
import type { AdminCouponRow, CouponRedemptionRow } from './types';

interface RedemptionHistoryModalProps {
  coupon: AdminCouponRow | null;
  onClose: () => void;
}

export function RedemptionHistoryModal({ coupon, onClose }: RedemptionHistoryModalProps) {
  const historyQuery = useQuery<{ items: CouponRedemptionRow[] }>({
    queryKey: ['admin-coupon-redemptions', coupon?.id],
    enabled: Boolean(coupon?.id),
    queryFn: () =>
      ApiClient.get(`/api/v1/admin/coupons/${encodeURIComponent(coupon!.id)}/redemptions`),
  });

  const items = historyQuery.data?.items || [];

  return (
    <Modal
      open={Boolean(coupon)}
      onClose={onClose}
      title={coupon ? `Redemption History · ${coupon.code}` : 'Redemption History'}
      subtitle="Newest redemptions first."
      size="lg"
    >
      {historyQuery.isLoading ? (
        <div aria-live="polite" className="space-y-3 py-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-[#f3f4f5]" />
          ))}
        </div>
      ) : historyQuery.isError ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex flex-col items-center justify-center py-10 text-center"
        >
          <AlertCircle className="h-7 w-7 text-[#991b1b]" />
          <div className="mt-3 text-sm font-semibold text-[#111111]">
            Unable to load redemption history
          </div>
          <p className="mt-1 text-xs text-[#5f5e61]">
            {historyQuery.error instanceof Error
              ? historyQuery.error.message
              : 'An unexpected error occurred.'}
          </p>
          <button
            type="button"
            onClick={() => historyQuery.refetch()}
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d]"
          >
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <History className="h-7 w-7 text-[#77777b]" />
          <div className="mt-3 text-sm font-semibold text-[#111111]">
            This coupon hasn&apos;t been redeemed yet
          </div>
          <p className="mt-1 text-xs text-[#5f5e61]">
            Completed orders using this code will appear here.
          </p>
        </div>
      ) : (
        <div className="max-h-80 overflow-y-auto rounded-xl bg-[#f7f7f5] divide-y divide-[#ececef]">
          {items.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
              <div className="min-w-0">
                <div className="truncate font-medium text-[#111111]">
                  {r.customerName || r.customerEmail || 'Customer'}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[#5f5e61]">
                  {r.orderNumber ? `#${r.orderNumber}` : r.orderId || '—'} ·{' '}
                  {formatIstDateTime(r.redeemedAt)}
                </div>
              </div>
              <div className="shrink-0 font-mono font-semibold text-[#111111]">
                -{formatCouponInr(r.discountApplied)}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex justify-end border-t border-[#ececef] pt-4">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
        >
          Close
        </button>
      </div>
    </Modal>
  );
}
