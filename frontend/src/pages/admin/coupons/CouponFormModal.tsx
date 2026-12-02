import React, { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, Loader2, Sparkles } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import {
  formatCouponInr,
  generateRandomCouponCode,
  istInputToIso,
  toIstInputValue,
  validateCouponForm,
} from './couponValidation';
import type { AdminCouponRow, CouponFormValues } from './types';

interface CouponFormModalProps {
  open: boolean;
  editingCoupon: AdminCouponRow | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function getInitialValues(coupon: AdminCouponRow | null): CouponFormValues {
  if (!coupon) {
    return {
      code: '',
      discountType: 'PERCENTAGE',
      discountValue: '',
      usageType: 'MULTIPLE_USE',
      usageLimit: '',
      minOrderAmount: '',
      maxDiscountAmount: '',
      expiresAtIst: toIstInputValue(),
      description: '',
      isActive: true,
    };
  }
  return {
    code: coupon.code,
    discountType: coupon.discountType === 'FIXED_AMOUNT' ? 'FIXED_AMOUNT' : 'PERCENTAGE',
    discountValue: String(coupon.discountValue ?? ''),
    usageType: coupon.usageType === 'SINGLE_USE' ? 'SINGLE_USE' : 'MULTIPLE_USE',
    usageLimit: coupon.usageLimit != null ? String(coupon.usageLimit) : '',
    minOrderAmount: coupon.minOrderAmount != null ? String(coupon.minOrderAmount) : '',
    maxDiscountAmount: coupon.maxDiscountAmount != null ? String(coupon.maxDiscountAmount) : '',
    expiresAtIst: toIstInputValue(coupon.expiresAt),
    description: coupon.description || '',
    isActive: Boolean(coupon.isActive),
  };
}

export function CouponFormModal({
  open,
  editingCoupon,
  onClose,
  onSaved,
}: CouponFormModalProps) {
  const isEdit = Boolean(editingCoupon);
  const initialValues = useMemo(() => getInitialValues(editingCoupon), [editingCoupon]);
  const [values, setValues] = useState<CouponFormValues>(initialValues);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    if (open) {
      setValues(getInitialValues(editingCoupon));
      setTouched({});
      setServerFieldErrors({});
      setServerError(null);
      setConfirmDiscard(false);
    }
  }, [open, editingCoupon]);

  const isDirty = useMemo(
    () => JSON.stringify(values) !== JSON.stringify(initialValues),
    [values, initialValues],
  );

  const clientErrors = useMemo(
    () =>
      validateCouponForm(values, {
        isEdit,
        usedCount: editingCoupon?.usedCount,
      }),
    [values, isEdit, editingCoupon?.usedCount],
  );
  const isValid = Object.keys(clientErrors).length === 0;

  const saveMutation = useMutation({
    mutationFn: () => {
      const expiresAt = istInputToIso(values.expiresAtIst);
      const common = {
        discountType: values.discountType,
        discountValue: Number(values.discountValue),
        usageType: values.usageType,
        usageLimit:
          values.usageType === 'SINGLE_USE'
            ? 1
            : values.usageLimit.trim()
              ? Number(values.usageLimit)
              : null,
        minOrderAmount: values.minOrderAmount.trim() ? Number(values.minOrderAmount) : null,
        maxDiscountAmount:
          values.discountType === 'PERCENTAGE' && values.maxDiscountAmount.trim()
            ? Number(values.maxDiscountAmount)
            : null,
        expiresAt,
        description: values.description.trim() || null,
        isActive: values.isActive,
      };

      if (editingCoupon) {
        return ApiClient.patch(`/api/v1/admin/coupons/${encodeURIComponent(editingCoupon.id)}`, common);
      }
      return ApiClient.post('/api/v1/admin/coupons', {
        ...common,
        code: values.code.trim().toUpperCase(),
      });
    },
    onSuccess: () => {
      setServerError(null);
      setServerFieldErrors({});
      onSaved(isEdit ? 'Coupon updated.' : 'Coupon created.');
    },
    onError: (err) => {
      setServerError(err instanceof Error ? err.message : 'Failed to save coupon.');
      const details = (err as { details?: Record<string, string | string[]> })?.details;
      if (details && typeof details === 'object') {
        const mapped: Record<string, string> = {};
        Object.entries(details).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setServerFieldErrors(mapped);
      }
    },
  });

  const handleRequestClose = () => {
    if (saveMutation.isPending) return;
    if (isDirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      code: true,
      discountValue: true,
      usageLimit: true,
      minOrderAmount: true,
      maxDiscountAmount: true,
      expiresAtIst: true,
      description: true,
    });
    if (!isValid || saveMutation.isPending) return;
    setServerError(null);
    setServerFieldErrors({});
    saveMutation.mutate();
  };

  const getFieldError = (field: string) =>
    serverFieldErrors[field] || (touched[field] ? clientErrors[field] : undefined);

  const isFixed = values.discountType === 'FIXED_AMOUNT';
  const summaryText = `${values.code.trim().toUpperCase() || 'CODE'} · ${
    isFixed
      ? `${formatCouponInr(Number(values.discountValue) || 0)} off`
      : `${values.discountValue || '0'}% off`
  }${
    !isFixed && values.maxDiscountAmount.trim()
      ? ` (up to ${formatCouponInr(Number(values.maxDiscountAmount))})`
      : ''
  }${
    values.minOrderAmount.trim()
      ? ` · Min ${formatCouponInr(Number(values.minOrderAmount))}`
      : ''
  } · ${
    values.usageType === 'SINGLE_USE'
      ? 'Single-Use (1)'
      : values.usageLimit.trim()
        ? `Multi-Use (${values.usageLimit})`
        : 'Multi-Use (Unlimited)'
  }`;

  return (
    <Modal
      open={open}
      onClose={handleRequestClose}
      title={isEdit ? `Edit Coupon ${editingCoupon?.code}` : 'Create Coupon'}
      subtitle={
        isEdit
          ? `Redemptions so far: ${editingCoupon?.usedCount ?? 0}`
          : 'Configure a promotional percentage coupon.'
      }
      size="lg"
    >
      <div className="flex max-h-[75vh] flex-col">
        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto pr-1">
          {/* Live Summary Line */}
          <div className="rounded-xl bg-[#f7f7f5] px-4 py-2.5 font-mono text-xs text-[#111111]">
            {summaryText}
          </div>

          {confirmDiscard && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#fef3c7] px-3.5 py-2.5 text-xs text-[#92400e]">
              <span>You have unsaved changes. Discard them?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="rounded-md bg-white px-2.5 py-1 font-medium text-[#111111]"
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md bg-[#111111] px-2.5 py-1 font-medium text-white"
                >
                  Discard
                </button>
              </div>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2.5 rounded-xl bg-[#fef2f2] px-3.5 py-3 text-xs text-[#991b1b]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* 1. Coupon Code + Generate */}
            <div className="sm:col-span-2">
              <label htmlFor="coupon-code" className="block text-xs font-medium text-[#111111]">
                Coupon Code *
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="coupon-code"
                  type="text"
                  readOnly={isEdit}
                  disabled={saveMutation.isPending}
                  value={values.code}
                  onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, code: e.target.value.toUpperCase() }))
                  }
                  placeholder="TAPTCH-SAVE20"
                  className="h-10 flex-1 rounded-xl bg-[#f7f7f5] px-3 font-mono text-sm uppercase text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] read-only:opacity-70"
                />
                {!isEdit && (
                  <button
                    type="button"
                    disabled={saveMutation.isPending}
                    onClick={() =>
                      setValues((v) => ({ ...v, code: generateRandomCouponCode() }))
                    }
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#f3f4f5] px-3.5 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Generate
                  </button>
                )}
              </div>
              {getFieldError('code') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('code')}</p>
              )}
            </div>

            {/* 2. Discount Type */}
            <div>
              <label htmlFor="coupon-dtype" className="block text-xs font-medium text-[#111111]">
                Discount Type *
              </label>
              <select
                id="coupon-dtype"
                disabled={saveMutation.isPending}
                value={values.discountType}
                onChange={(e) => {
                  const nextType = e.target.value as 'PERCENTAGE' | 'FIXED_AMOUNT';
                  setValues((v) => ({
                    ...v,
                    discountType: nextType,
                    maxDiscountAmount: nextType === 'FIXED_AMOUNT' ? '' : v.maxDiscountAmount,
                  }));
                }}
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED_AMOUNT">Fixed Amount (₹)</option>
              </select>
            </div>

            {/* 3. Discount Value */}
            <div>
              <label htmlFor="coupon-dval" className="block text-xs font-medium text-[#111111]">
                {isFixed ? 'Discount Amount ₹ *' : 'Discount % (1–100) *'}
              </label>
              <input
                id="coupon-dval"
                type="number"
                min={1}
                max={isFixed ? 1000000 : 100}
                step={isFixed ? '1' : '0.01'}
                disabled={saveMutation.isPending}
                value={values.discountValue}
                onBlur={() => setTouched((t) => ({ ...t, discountValue: true }))}
                onChange={(e) => setValues((v) => ({ ...v, discountValue: e.target.value }))}
                placeholder={isFixed ? '250' : '20'}
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              />
              {getFieldError('discountValue') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('discountValue')}</p>
              )}
            </div>

            {/* 4. Usage Type */}
            <div>
              <label htmlFor="coupon-utype" className="block text-xs font-medium text-[#111111]">
                Usage Type *
              </label>
              <select
                id="coupon-utype"
                disabled={saveMutation.isPending}
                value={values.usageType}
                onChange={(e) => {
                  const nextType = e.target.value as 'MULTIPLE_USE' | 'SINGLE_USE';
                  setValues((v) => ({
                    ...v,
                    usageType: nextType,
                    usageLimit: nextType === 'SINGLE_USE' ? '1' : '',
                  }));
                }}
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              >
                <option value="MULTIPLE_USE">Multi-Use</option>
                <option value="SINGLE_USE">Single-Use</option>
              </select>
            </div>

            {/* 5. Usage Limit */}
            <div>
              <label htmlFor="coupon-ulimit" className="block text-xs font-medium text-[#111111]">
                Usage Limit (optional)
              </label>
              <input
                id="coupon-ulimit"
                type="number"
                min={1}
                step={1}
                disabled={saveMutation.isPending || values.usageType === 'SINGLE_USE'}
                value={values.usageType === 'SINGLE_USE' ? '1' : values.usageLimit}
                onBlur={() => setTouched((t) => ({ ...t, usageLimit: true }))}
                onChange={(e) => setValues((v) => ({ ...v, usageLimit: e.target.value }))}
                placeholder="Unlimited"
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
              />
              {getFieldError('usageLimit') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('usageLimit')}</p>
              )}
            </div>

            {/* 6. Minimum Order Value */}
            <div>
              <label htmlFor="coupon-min" className="block text-xs font-medium text-[#111111]">
                Minimum Order Value ₹ (optional)
              </label>
              <input
                id="coupon-min"
                type="number"
                min={0}
                step={1}
                disabled={saveMutation.isPending}
                value={values.minOrderAmount}
                onBlur={() => setTouched((t) => ({ ...t, minOrderAmount: true }))}
                onChange={(e) => setValues((v) => ({ ...v, minOrderAmount: e.target.value }))}
                placeholder="0"
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              />
              {getFieldError('minOrderAmount') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('minOrderAmount')}</p>
              )}
            </div>

            {/* 7. Max Discount Cap (only for Percentage) */}
            {!isFixed && (
              <div>
                <label htmlFor="coupon-cap" className="block text-xs font-medium text-[#111111]">
                  Max Discount Cap ₹ (optional)
                </label>
                <input
                  id="coupon-cap"
                  type="number"
                  min={0}
                  step={1}
                  disabled={saveMutation.isPending}
                  value={values.maxDiscountAmount}
                  onBlur={() => setTouched((t) => ({ ...t, maxDiscountAmount: true }))}
                  onChange={(e) => setValues((v) => ({ ...v, maxDiscountAmount: e.target.value }))}
                  placeholder="No cap"
                  className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
                />
                {getFieldError('maxDiscountAmount') && (
                  <p className="mt-1 text-xs text-[#991b1b]">
                    {getFieldError('maxDiscountAmount')}
                  </p>
                )}
              </div>
            )}

            {/* 8. Expiry Date & Time (IST) */}
            <div className="sm:col-span-2">
              <label htmlFor="coupon-expiry" className="block text-xs font-medium text-[#111111]">
                Expiry Date &amp; Time (IST) *
              </label>
              <input
                id="coupon-expiry"
                type="datetime-local"
                disabled={saveMutation.isPending}
                value={values.expiresAtIst}
                onBlur={() => setTouched((t) => ({ ...t, expiresAtIst: true }))}
                onChange={(e) => setValues((v) => ({ ...v, expiresAtIst: e.target.value }))}
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              />
              {(getFieldError('expiresAtIst') || serverFieldErrors.expiresAt) && (
                <p className="mt-1 text-xs text-[#991b1b]">
                  {getFieldError('expiresAtIst') || serverFieldErrors.expiresAt}
                </p>
              )}
            </div>

            {/* 9. Description */}
            <div className="sm:col-span-2">
              <label htmlFor="coupon-desc" className="block text-xs font-medium text-[#111111]">
                Description / Internal Note (optional)
              </label>
              <textarea
                id="coupon-desc"
                rows={2}
                disabled={saveMutation.isPending}
                value={values.description}
                onBlur={() => setTouched((t) => ({ ...t, description: true }))}
                onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))}
                placeholder="Campaign or internal note..."
                className="mt-1.5 w-full rounded-xl bg-[#f7f7f5] p-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              />
              {getFieldError('description') && (
                <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('description')}</p>
              )}
            </div>

            {/* 10. Active immediately */}
            <div className="sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#111111]">
                <input
                  type="checkbox"
                  disabled={saveMutation.isPending}
                  checked={values.isActive}
                  onChange={(e) => setValues((v) => ({ ...v, isActive: e.target.checked }))}
                  className="h-4 w-4 rounded border-[#d4d4d8] text-[#111111] focus:ring-[#111111]"
                />
                Coupon is active immediately
              </label>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-[#ececef] pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleRequestClose}
              disabled={saveMutation.isPending}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValid || saveMutation.isPending}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d] disabled:opacity-40"
            >
              {saveMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saveMutation.isPending
                ? 'Saving...'
                : isEdit
                  ? 'Save Changes'
                  : 'Create Coupon'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
