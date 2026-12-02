import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, RotateCcw } from 'lucide-react';
import { ApiClient } from '../../services/api';
import { useAdminPermissions } from '../../hooks/useAdminPermissions';
import { Modal } from '../../components/ui/modal';
import { useDebouncedValue } from './cards/useAdminCardLookups';
import {
  formatIstDateTime,
  formatShippingInr,
  validateShippingForm,
  type ShippingFormValues,
  type ShippingSettingsDto,
} from './shipping/shippingValidation';

function dtoToFormValues(dto: ShippingSettingsDto): ShippingFormValues {
  return {
    shippingEnabled: Boolean(dto.shippingEnabled),
    defaultShippingCharge: String(dto.defaultShippingCharge ?? 0),
    freeShippingEnabled: Boolean(dto.freeShippingEnabled),
    freeShippingThreshold: String(dto.freeShippingThreshold ?? 0),
    minOrderAmount: dto.minOrderAmount != null ? String(dto.minOrderAmount) : '',
    maxOrderAmount: dto.maxOrderAmount != null ? String(dto.maxOrderAmount) : '',
    minShippingCharge: String(dto.minShippingCharge ?? 0),
    maxShippingCharge: String(dto.maxShippingCharge ?? 0),
  };
}

export function AdminShippingPage() {
  const queryClient = useQueryClient();
  const { can } = useAdminPermissions();
  const canManage = can('settings.manage');

  const settingsQuery = useQuery<ShippingSettingsDto>({
    queryKey: ['admin-shipping-settings'],
    staleTime: 60 * 1000,
    queryFn: () => ApiClient.get<ShippingSettingsDto>('/api/v1/admin/shipping/settings'),
  });

  const [values, setValues] = useState<ShippingFormValues | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  useEffect(() => {
    if (settingsQuery.data) {
      setValues(dtoToFormValues(settingsQuery.data));
      setServerError(null);
      setServerFieldErrors({});
    }
  }, [settingsQuery.data]);

  const savedValues = useMemo(
    () => (settingsQuery.data ? dtoToFormValues(settingsQuery.data) : null),
    [settingsQuery.data],
  );

  const isDirty = useMemo(() => {
    if (!values || !savedValues) return false;
    return JSON.stringify(values) !== JSON.stringify(savedValues);
  }, [values, savedValues]);

  const validation = useMemo(
    () =>
      values
        ? validateShippingForm(values)
        : { errors: {}, parsed: null },
    [values],
  );

  const isValid = Object.keys(validation.errors).length === 0 && Boolean(validation.parsed);

  const debouncedParsed = useDebouncedValue(validation.parsed, 250);

  const previewQuery = useQuery<{
    samples: Array<{ subtotal: number; shippingCharge: number }>;
  }>({
    queryKey: ['admin-shipping-preview', debouncedParsed],
    enabled: Boolean(debouncedParsed),
    staleTime: 0,
    retry: false,
    queryFn: () =>
      ApiClient.post('/api/v1/admin/shipping/settings/preview', debouncedParsed!),
  });

  const invalidateShipping = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['admin-shipping-settings'] });
    queryClient.invalidateQueries({ queryKey: ['shipping-settings'] });
  }, [queryClient]);

  const saveMutation = useMutation({
    mutationFn: () =>
      ApiClient.put<ShippingSettingsDto>('/api/v1/admin/shipping/settings', {
        ...validation.parsed!,
        expectedUpdatedAt: settingsQuery.data?.updatedAt,
      }),
    onSuccess: (updated) => {
      setServerError(null);
      setServerFieldErrors({});
      setSaveSuccess('Shipping settings saved.');
      window.setTimeout(() => setSaveSuccess(null), 2800);
      queryClient.setQueryData(['admin-shipping-settings'], updated);
      invalidateShipping();
    },
    onError: (err) => {
      setSaveSuccess(null);
      setServerError(err instanceof Error ? err.message : 'Failed to save shipping settings.');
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

  const resetMutation = useMutation({
    mutationFn: () =>
      ApiClient.post<ShippingSettingsDto>('/api/v1/admin/shipping/settings/reset', {}),
    onSuccess: (updated) => {
      setResetError(null);
      setResetOpen(false);
      setSaveSuccess('Shipping settings reset to defaults.');
      window.setTimeout(() => setSaveSuccess(null), 2800);
      queryClient.setQueryData(['admin-shipping-settings'], updated);
      invalidateShipping();
    },
    onError: (err) => {
      setResetError(err instanceof Error ? err.message : 'Failed to reset settings.');
    },
  });

  const handleCancelChanges = () => {
    if (!savedValues) return;
    setValues(savedValues);
    setServerError(null);
    setServerFieldErrors({});
  };

  const isFreeForAll = Boolean(
    values &&
      (!values.shippingEnabled ||
        (values.freeShippingEnabled && Number(values.freeShippingThreshold || 0) === 0)),
  );

  const getFieldError = (field: string) =>
    serverFieldErrors[field] || validation.errors[field];

  const isSaving = saveMutation.isPending;

  return (
    <div className="min-h-screen bg-[#f7f7f5] pb-24 md:pb-12">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
        {/* Editorial Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#111111] sm:text-3xl">
              Shipping &amp; Delivery
            </h1>
            <p className="mt-1 text-sm text-[#5f5e61]">
              Manage global delivery charges, free shipping thresholds, and order limits.
            </p>
          </div>

          {canManage && settingsQuery.data && (
            <button
              type="button"
              onClick={() => {
                setResetError(null);
                setResetOpen(true);
              }}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-white px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#ececef]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to Defaults
            </button>
          )}
        </header>

        {settingsQuery.isLoading || !values ? (
          <div aria-live="polite" className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-96 animate-pulse rounded-2xl bg-white lg:col-span-7" />
            <div className="h-72 animate-pulse rounded-2xl bg-white lg:col-span-5" />
          </div>
        ) : settingsQuery.isError ? (
          <div
            role="alert"
            className="mt-6 flex flex-col items-center justify-center rounded-2xl bg-white px-6 py-16 text-center"
          >
            <AlertCircle className="h-8 w-8 text-[#991b1b]" />
            <h2 className="mt-3 text-base font-semibold text-[#111111]">
              Unable to load shipping settings
            </h2>
            <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
              {settingsQuery.error instanceof Error
                ? settingsQuery.error.message
                : 'An unexpected error occurred.'}
            </p>
            <button
              type="button"
              onClick={() => settingsQuery.refetch()}
              className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: General Shipping Configuration */}
            <section className="rounded-2xl bg-white p-5 sm:p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-3 border-b border-[#ececef] pb-4">
                <h2 className="text-base font-semibold text-[#111111]">
                  General Shipping Configuration
                </h2>
                {isFreeForAll && (
                  <span className="inline-flex items-center rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-[11px] font-medium text-[#166534]">
                    FREE SHIPPING
                  </span>
                )}
              </div>

              {serverError && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#fef2f2] px-3.5 py-3 text-xs text-[#991b1b]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{serverError}</span>
                </div>
              )}

              {saveSuccess && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mt-4 flex items-center gap-2 rounded-xl bg-[#dcfce7] px-3.5 py-2.5 text-xs font-medium text-[#166534]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{saveSuccess}</span>
                </div>
              )}

              {/* Toggles */}
              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between gap-4 rounded-xl bg-[#f7f7f5] px-4 py-3">
                  <div>
                    <div className="text-xs font-semibold text-[#111111]">Shipping Enabled</div>
                    <div className="text-[11px] text-[#5f5e61]">
                      When off, shipping is ₹0 on every order.
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={values.shippingEnabled}
                    aria-label="Shipping Enabled"
                    disabled={!canManage || isSaving}
                    onClick={() =>
                      setValues((v) => (v ? { ...v, shippingEnabled: !v.shippingEnabled } : v))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                      values.shippingEnabled
                        ? 'border-[#111111] bg-[#111111]'
                        : 'border-[#a1a1aa] bg-[#a1a1aa]'
                    } disabled:opacity-50`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                        values.shippingEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-xl bg-[#f7f7f5] px-4 py-3">
                  <div>
                    <div className="text-xs font-semibold text-[#111111]">Free Shipping</div>
                    <div className="text-[11px] text-[#5f5e61]">
                      Threshold ₹0 makes delivery free on all orders.
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={values.freeShippingEnabled}
                    aria-label="Free Shipping"
                    disabled={!canManage || isSaving}
                    onClick={() =>
                      setValues((v) =>
                        v ? { ...v, freeShippingEnabled: !v.freeShippingEnabled } : v,
                      )
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                      values.freeShippingEnabled
                        ? 'border-[#111111] bg-[#111111]'
                        : 'border-[#a1a1aa] bg-[#a1a1aa]'
                    } disabled:opacity-50`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                        values.freeShippingEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* 6 Numeric Inputs */}
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(
                  [
                    {
                      key: 'defaultShippingCharge',
                      label: 'Default Shipping Charge',
                      placeholder: '0',
                    },
                    {
                      key: 'freeShippingThreshold',
                      label: 'Free Shipping Threshold',
                      placeholder: '0',
                    },
                    {
                      key: 'minShippingCharge',
                      label: 'Minimum Shipping Charge',
                      placeholder: '0',
                    },
                    {
                      key: 'maxShippingCharge',
                      label: 'Maximum Shipping Charge (0 = no cap)',
                      placeholder: '0',
                    },
                    {
                      key: 'minOrderAmount',
                      label: 'Minimum Order Amount (optional)',
                      placeholder: 'No minimum',
                    },
                    {
                      key: 'maxOrderAmount',
                      label: 'Maximum Order Amount (optional)',
                      placeholder: 'No maximum',
                    },
                  ] as const
                ).map((field) => {
                  const err = getFieldError(field.key);
                  return (
                    <div key={field.key}>
                      <label
                        htmlFor={`ship-${field.key}`}
                        className="block text-xs font-medium text-[#111111]"
                      >
                        {field.label}
                      </label>
                      <div className="relative mt-1.5">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#77777b]">
                          ₹
                        </span>
                        <input
                          id={`ship-${field.key}`}
                          type="text"
                          inputMode="decimal"
                          disabled={!canManage || isSaving}
                          value={values[field.key]}
                          onChange={(e) =>
                            setValues((v) =>
                              v ? { ...v, [field.key]: e.target.value } : v,
                            )
                          }
                          placeholder={field.placeholder}
                          className="h-10 w-full rounded-xl bg-[#f7f7f5] pl-8 pr-3 font-mono text-sm text-[#111111] placeholder:text-[#77777b] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
                        />
                      </div>
                      {err && <p className="mt-1 text-xs text-[#991b1b]">{err}</p>}
                    </div>
                  );
                })}
              </div>

              {/* Footer */}
              <div className="mt-6 flex flex-col gap-3 border-t border-[#ececef] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-[11px] text-[#77777b]">
                  Last updated:{' '}
                  <span className="font-mono text-[#5f5e61]">
                    {formatIstDateTime(settingsQuery.data?.updatedAt)}
                  </span>
                </div>

                {canManage && (
                  <div className="hidden items-center gap-2 sm:flex">
                    <button
                      type="button"
                      disabled={!isDirty || isSaving}
                      onClick={handleCancelChanges}
                      className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea] disabled:opacity-40"
                    >
                      Cancel Changes
                    </button>
                    <button
                      type="button"
                      disabled={!isDirty || !isValid || isSaving}
                      onClick={() => saveMutation.mutate()}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d] disabled:opacity-40"
                    >
                      {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {isSaving ? 'Saving...' : 'Save Settings'}
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Right: Shipping Rule Preview */}
            <section className="rounded-2xl bg-white p-5 sm:p-6 lg:col-span-5">
              <div className="flex items-center justify-between border-b border-[#ececef] pb-4">
                <h2 className="text-base font-semibold text-[#111111]">
                  Shipping Rule Preview
                </h2>
                {previewQuery.isFetching && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#5f5e61]" />
                )}
              </div>

              <div aria-live="polite" className="mt-4 divide-y divide-[#ececef]">
                {(previewQuery.data?.samples || [
                  { subtotal: 500, shippingCharge: 0 },
                  { subtotal: 1499, shippingCharge: 0 },
                  { subtotal: 2500, shippingCharge: 0 },
                ]).map((row) => (
                  <div
                    key={row.subtotal}
                    className="flex items-center justify-between py-3.5 text-xs"
                  >
                    <span className="font-mono text-[#5f5e61]">
                      Order {formatShippingInr(row.subtotal)}
                    </span>
                    {row.shippingCharge === 0 ? (
                      <span className="font-mono font-semibold text-[#166534]">
                        FREE (₹0)
                      </span>
                    ) : (
                      <span className="font-mono font-semibold text-[#111111]">
                        {formatShippingInr(row.shippingCharge)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Mobile Sticky Save/Cancel Bar */}
      {canManage && values && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2.5 border-t border-[#ececef] bg-white px-4 py-3 sm:hidden">
          <button
            type="button"
            disabled={!isDirty || isSaving}
            onClick={handleCancelChanges}
            className="inline-flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-xl bg-[#f3f4f5] text-xs font-medium text-[#111111] disabled:opacity-40"
          >
            Cancel Changes
          </button>
          <button
            type="button"
            disabled={!isDirty || !isValid || isSaving}
            onClick={() => saveMutation.mutate()}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#111111] text-xs font-medium text-white disabled:opacity-40"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isSaving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      )}

      {/* Reset to Defaults Modal */}
      <Modal
        open={resetOpen}
        onClose={() => {
          if (!resetMutation.isPending) setResetOpen(false);
        }}
        title="Reset Shipping Settings?"
        subtitle="This will restore the default configuration:"
        size="sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[#f7f7f5] p-3.5 text-xs text-[#111111] space-y-1">
            <div>Shipping Enabled: On</div>
            <div>Free Shipping: On (Threshold: ₹0)</div>
            <div>Default / Min / Max Shipping Charge: ₹0</div>
            <div>Min / Max Order Amount: None</div>
          </div>

          {resetError && (
            <div
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2 rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#991b1b]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{resetError}</span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-[#ececef] pt-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              disabled={resetMutation.isPending}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={resetMutation.isPending}
              onClick={() => resetMutation.mutate()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white disabled:opacity-50"
            >
              {resetMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {resetMutation.isPending ? 'Resetting...' : 'Reset to Defaults'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
