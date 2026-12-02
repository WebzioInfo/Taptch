import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import type { AdminCouponRow } from './types';

interface ToggleCouponModalProps {
  coupon: AdminCouponRow | null;
  onClose: () => void;
  onToggled: (message: string) => void;
}

export function ToggleCouponModal({ coupon, onClose, onToggled }: ToggleCouponModalProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
  }, [coupon?.id]);

  const nextActive = coupon ? !coupon.isActive : true;

  const toggleMutation = useMutation({
    mutationFn: () =>
      ApiClient.patch(`/api/v1/admin/coupons/${encodeURIComponent(coupon!.id)}`, {
        isActive: nextActive,
      }),
    onSuccess: () => {
      setErrorMsg(null);
      onToggled(
        nextActive
          ? `Coupon ${coupon?.code} activated.`
          : `Coupon ${coupon?.code} deactivated.`,
      );
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update coupon status.');
    },
  });

  if (!coupon) return null;

  return (
    <Modal
      open={Boolean(coupon)}
      onClose={() => {
        if (!toggleMutation.isPending) onClose();
      }}
      title={nextActive ? `Activate ${coupon.code}?` : `Deactivate ${coupon.code}?`}
      subtitle={
        nextActive
          ? 'Customers will be able to apply this coupon at checkout.'
          : 'Customers will no longer be able to apply this coupon at checkout.'
      }
      size="sm"
    >
      <div className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl bg-[#fef2f2] px-3.5 py-3 text-xs text-[#991b1b]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-[#ececef] pt-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={toggleMutation.isPending}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={toggleMutation.isPending}
            onClick={() => toggleMutation.mutate()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d] disabled:opacity-50"
          >
            {toggleMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {toggleMutation.isPending
              ? 'Updating...'
              : nextActive
                ? 'Activate'
                : 'Deactivate'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

interface DeleteCouponModalProps {
  coupon: AdminCouponRow | null;
  onClose: () => void;
  onDeleted: (message: string) => void;
  onSwitchToDeactivate: (coupon: AdminCouponRow) => void;
}

export function DeleteCouponModal({
  coupon,
  onClose,
  onDeleted,
  onSwitchToDeactivate,
}: DeleteCouponModalProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
  }, [coupon?.id]);

  const hasRedemptions = Boolean(coupon && coupon.usedCount > 0);

  const deleteMutation = useMutation({
    mutationFn: () =>
      ApiClient.delete(`/api/v1/admin/coupons/${encodeURIComponent(coupon!.id)}`),
    onSuccess: () => {
      setErrorMsg(null);
      onDeleted(`Deleted coupon ${coupon?.code}.`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete coupon.');
    },
  });

  if (!coupon) return null;

  return (
    <Modal
      open={Boolean(coupon)}
      onClose={() => {
        if (!deleteMutation.isPending) onClose();
      }}
      title={`Delete ${coupon.code}?`}
      subtitle={
        hasRedemptions
          ? 'This coupon has redemptions. Deactivate it instead.'
          : 'This coupon will be permanently removed.'
      }
      size="sm"
    >
      <div className="space-y-4">
        {errorMsg && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-xl bg-[#fef2f2] px-3.5 py-3 text-xs text-[#991b1b]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-[#ececef] pt-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={deleteMutation.isPending}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea] disabled:opacity-50"
          >
            Cancel
          </button>
          {hasRedemptions ? (
            <button
              type="button"
              onClick={() => onSwitchToDeactivate(coupon)}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
            >
              Deactivate instead
            </button>
          ) : (
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#991b1b] px-5 text-xs font-medium text-white hover:bg-[#7f1d1d] disabled:opacity-50"
            >
              {deleteMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {deleteMutation.isPending ? 'Deleting...' : 'Delete Coupon'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
