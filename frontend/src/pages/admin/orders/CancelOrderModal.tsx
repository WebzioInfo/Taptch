import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import type { AdminOrderRow } from './types';

interface CancelOrderModalProps {
  order: AdminOrderRow | null;
  onClose: () => void;
  onCancelled: (message: string) => void;
}

export function CancelOrderModal({ order, onClose, onCancelled }: CancelOrderModalProps) {
  const [reason, setReason] = useState('');
  const [confirmDispatchedReturn, setConfirmDispatchedReturn] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setReason('');
    setConfirmDispatchedReturn(false);
    setFormError(null);
  }, [order?.id]);

  const upperStatus = (order?.orderStatus || '').toUpperCase();
  const isShipped = upperStatus === 'DISPATCHED' || upperStatus === 'SHIPPED';

  const mutation = useMutation({
    mutationFn: () => {
      if (!order) throw new Error('No order selected.');
      return ApiClient.post(`/api/v1/admin/orders/${order.id}/cancel`, {
        reason: reason.trim(),
        expectedCurrentStatus: order.orderStatus,
        ...(isShipped ? { confirmDispatchedReturn } : {}),
      });
    },
    onSuccess: () => {
      setFormError(null);
      onCancelled(`Order #${order?.orderNumber} cancelled.`);
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Failed to cancel order.');
    },
  });

  if (!order) return null;

  const canSubmit =
    reason.trim().length >= 3 &&
    (!isShipped || confirmDispatchedReturn) &&
    !mutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setFormError(null);
    mutation.mutate();
  };

  return (
    <Modal
      open={Boolean(order)}
      onClose={onClose}
      title={`Cancel Order #${order.orderNumber}`}
      subtitle="This action cannot be undone."
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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

        <div>
          <label htmlFor="cancel-reason" className="block text-xs font-medium text-[#111111]">
            Cancellation Reason
          </label>
          <textarea
            id="cancel-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Provide a reason for cancelling this order..."
            className="mt-1.5 w-full rounded-xl bg-[#f7f7f5] p-3 text-xs text-[#111111] placeholder:text-[#77777b] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
          />
        </div>

        {isShipped && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-[#f7f7f5] p-3 text-xs text-[#111111]">
            <input
              type="checkbox"
              checked={confirmDispatchedReturn}
              onChange={(e) => setConfirmDispatchedReturn(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#d4d4d8] text-[#111111]"
            />
            <span>I confirm the dispatched shipment is being returned or intercepted.</span>
          </label>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-[#ececef] pt-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea] disabled:opacity-50"
          >
            Keep Order
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d] disabled:opacity-40"
          >
            {mutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {mutation.isPending ? 'Cancelling...' : 'Cancel Order'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
