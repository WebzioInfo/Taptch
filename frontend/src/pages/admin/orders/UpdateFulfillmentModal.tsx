import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Check, CheckCircle2, Loader2, Lock } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import {
  FULFILLMENT_STAGES,
  formatOrderStatusLabel,
  type FulfillmentStage,
} from './orderLabels';
import type { AdminOrderRow } from './types';

interface UpdateFulfillmentModalProps {
  order: AdminOrderRow | null;
  onClose: () => void;
  onUpdated: (message: string) => void;
}

export function UpdateFulfillmentModal({
  order,
  onClose,
  onUpdated,
}: UpdateFulfillmentModalProps) {
  const queryClient = useQueryClient();
  const [confirmed, setConfirmed] = useState(false);
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [successStage, setSuccessStage] = useState<FulfillmentStage | null>(null);

  const {
    data: authoritativeOrder,
    isLoading: loadingLatestOrder,
    isFetching: refreshingLatestOrder,
    refetch: refetchLatestOrder,
  } = useQuery({
    queryKey: ['admin-order-detail', order?.id],
    queryFn: () => ApiClient.get<AdminOrderRow>(`/api/v1/admin/orders/${order!.id}`),
    enabled: Boolean(order?.id),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const activeOrder = authoritativeOrder ?? order;

  useEffect(() => {
    setConfirmed(false);
    setCourierName('');
    setTrackingNumber('');
    setTrackingUrl('');
    setFormError(null);
    setSuccessStage(null);
  }, [order?.id]);

  const currentStatus = (activeOrder?.orderStatus || 'ORDER_CONFIRMED').toUpperCase();
  const currentIdx = FULFILLMENT_STAGES.indexOf(currentStatus as FulfillmentStage);
  const nextStage: FulfillmentStage | null =
    currentIdx === -1
      ? 'ORDER_CONFIRMED'
      : currentIdx < FULFILLMENT_STAGES.length - 1
        ? FULFILLMENT_STAGES[currentIdx + 1]
        : null;

  const isDelivered = currentStatus === 'DELIVERED';
  const isShippingStep = nextStage === 'DISPATCHED';

  const mutation = useMutation({
    mutationFn: () => {
      if (!activeOrder || !nextStage) throw new Error('No next stage available.');
      return ApiClient.patch(`/api/v1/admin/orders/${activeOrder.id}/fulfillment`, {
        orderStatus: nextStage,
        expectedCurrentStatus: currentStatus,
        ...(isShippingStep
          ? {
              courierName: courierName.trim() || undefined,
              trackingNumber: trackingNumber.trim() || undefined,
              trackingUrl: trackingUrl.trim() || undefined,
            }
          : {}),
      });
    },
    onSuccess: () => {
      setFormError(null);
      setSuccessStage(nextStage);
      if (activeOrder?.id) {
        void queryClient.invalidateQueries({ queryKey: ['admin-order-detail', activeOrder.id] });
      }
      void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      onUpdated(`Order #${activeOrder?.orderNumber} updated to ${formatOrderStatusLabel(nextStage)}.`);
    },
    onError: (err) => {
      const statusCode = (err as Error & { statusCode?: number }).statusCode;
      if (statusCode === 409) {
        setConfirmed(false);
        void refetchLatestOrder();
        void queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
        setFormError(
          "This order was updated elsewhere. We've refreshed the latest order status. Please review and try again.",
        );
        return;
      }
      setFormError(err instanceof Error ? err.message : 'Failed to update fulfillment.');
    },
  });

  if (!order) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed || !nextStage) return;
    if (isShippingStep && !courierName.trim()) {
      setFormError('Enter the courier name before marking as Shipped.');
      return;
    }
    setFormError(null);
    mutation.mutate();
  };

  return (
    <Modal
      open={Boolean(order)}
      onClose={onClose}
      title={`Update Order #${order.orderNumber}`}
      subtitle={`Current stage: ${formatOrderStatusLabel(currentStatus)}`}
      size="md"
    >
      {successStage ? (
        <div className="space-y-5 py-2">
          <div className="flex items-start gap-3 rounded-xl bg-[#f7f7f5] p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#166534]" />
            <div>
              <div className="text-sm font-semibold text-[#111111]">
                Fulfillment Updated
              </div>
              <p className="mt-1 text-xs text-[#3B475B]">
                Order #{order.orderNumber} is now{' '}
                <span className="font-medium text-[#111111]">
                  {formatOrderStatusLabel(successStage)}
                </span>
                .
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Step-by-step lifecycle */}
          <div className="space-y-2">
            {FULFILLMENT_STAGES.map((stage, idx) => {
              const isCompleted = currentIdx >= idx;
              const isNext = stage === nextStage;
              const isLocked = !isCompleted && !isNext;
              return (
                <div
                  key={stage}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs ${
                    isNext
                      ? 'bg-[#111111] text-white'
                      : isCompleted
                        ? 'bg-[#f7f7f5] text-[#111111]'
                        : 'bg-[#f7f7f5] text-[#64748B] opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5 text-[#166534]" />
                    ) : isLocked ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <span className="inline-block h-2 w-2 rounded-full bg-white" />
                    )}
                    <span className="font-medium">{formatOrderStatusLabel(stage)}</span>
                  </div>
                  <span className="text-[11px]">
                    {isCompleted ? 'Completed' : isNext ? 'Next step' : 'Locked'}
                  </span>
                </div>
              );
            })}
          </div>

          {formError && (
            <div
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-xl bg-[#fef2f2] px-3.5 py-3 text-xs text-[#991b1b]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {isShippingStep && (
            <div className="space-y-3 rounded-xl bg-[#f7f7f5] p-4">
              <div>
                <label
                  htmlFor="fulfill-courier"
                  className="block text-xs font-medium text-[#111111]"
                >
                  Courier Name
                </label>
                <input
                  id="fulfill-courier"
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="e.g. BlueDart, Delhivery"
                  className="mt-1.5 h-10 w-full rounded-lg bg-white px-3 text-xs text-[#111111] placeholder:text-[#64748B] focus:outline-none focus:ring-1 focus:ring-[#111111]"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="fulfill-tracking"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    Tracking Number (optional)
                  </label>
                  <input
                    id="fulfill-tracking"
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="AWB / Tracking ID"
                    className="mt-1.5 h-10 w-full rounded-lg bg-white px-3 font-mono text-xs text-[#111111] placeholder:text-[#64748B] focus:outline-none focus:ring-1 focus:ring-[#111111]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="fulfill-url"
                    className="block text-xs font-medium text-[#111111]"
                  >
                    Tracking URL (optional)
                  </label>
                  <input
                    id="fulfill-url"
                    type="url"
                    value={trackingUrl}
                    onChange={(e) => setTrackingUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1.5 h-10 w-full rounded-lg bg-white px-3 font-mono text-xs text-[#111111] placeholder:text-[#64748B] focus:outline-none focus:ring-1 focus:ring-[#111111]"
                  />
                </div>
              </div>
            </div>
          )}

          {!isDelivered && nextStage && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-[#f7f7f5] p-3.5 text-xs text-[#111111]">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#d4d4d8] text-[#111111] focus:ring-[#111111]"
              />
              <span>
                I confirm moving Order #{order.orderNumber} to{' '}
                <span className="font-semibold">{formatOrderStatusLabel(nextStage)}</span>.
              </span>
            </label>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-[#ececef] pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#F3F4F6] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea] disabled:opacity-50"
            >
              Close
            </button>
            {!isDelivered && nextStage && (
              <button
                type="submit"
                disabled={!confirmed || mutation.isPending || loadingLatestOrder || refreshingLatestOrder}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d] disabled:opacity-40"
              >
                {(mutation.isPending || loadingLatestOrder || refreshingLatestOrder) && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                {mutation.isPending
                  ? 'Updating...'
                  : loadingLatestOrder || refreshingLatestOrder
                    ? 'Syncing status...'
                    : `Move to ${formatOrderStatusLabel(nextStage)}`}
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
