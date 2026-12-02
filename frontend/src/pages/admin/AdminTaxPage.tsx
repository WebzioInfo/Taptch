import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, Receipt, RotateCcw } from 'lucide-react';
import { ApiClient } from '../../services/api';
import { useAdminPermissions } from '../../hooks/useAdminPermissions';
import { Modal } from '../../components/ui/modal';
import { useDebouncedValue } from './cards/useAdminCardLookups';
import { formatIstDateTime } from './shipping/shippingValidation';
import {
  formatTaxInr,
  validateTaxForm,
  type TaxFormValues,
  type TaxMethod,
  type TaxSettingsDto,
} from './tax/taxValidation';

interface TaxPreviewSample {
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  taxLabel: string;
  taxRate: number;
  taxMethod: TaxMethod;
  gstEnabled: boolean;
}

function dtoToFormValues(dto: TaxSettingsDto): TaxFormValues {
  return {
    gstEnabled: Boolean(dto.gstEnabled),
    gstRate: String(dto.gstRate ?? 0),
    taxMethod: dto.taxMethod === 'inclusive' ? 'inclusive' : 'exclusive',
    taxLabel: dto.taxLabel || 'GST',
    gstin: dto.gstin || '',
  };
}

export function AdminTaxPage() {
  const queryClient = useQueryClient();
  const { can } = useAdminPermissions();
  const canManage = can('settings.manage');

  const settingsQuery = useQuery<TaxSettingsDto>({
    queryKey: ['admin-tax-settings'],
    staleTime: 60 * 1000,
    queryFn: () => ApiClient.get<TaxSettingsDto>('/api/v1/admin/tax/settings'),
  });

  const [values, setValues] = useState<TaxFormValues | null>(null);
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
    () => (values ? validateTaxForm(values) : { errors: {}, parsed: null }),
    [values],
  );

  const isValid = Object.keys(validation.errors).length === 0 && Boolean(validation.parsed);
  const debouncedParsed = useDebouncedValue(validation.parsed, 250);

  const previewQuery = useQuery<{ samples: TaxPreviewSample[] }>({
    queryKey: ['admin-tax-preview', debouncedParsed],
    enabled: Boolean(debouncedParsed),
    staleTime: 0,
    retry: false,
    queryFn: () =>
      ApiClient.post('/api/v1/admin/tax/settings/preview', debouncedParsed!),
  });

  const invalidateTax = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['admin-tax-settings'] });
    queryClient.invalidateQueries({ queryKey: ['tax-settings'] });
  }, [queryClient]);

  const saveMutation = useMutation({
    mutationFn: () =>
      ApiClient.put<TaxSettingsDto>('/api/v1/admin/tax/settings', {
        ...validation.parsed!,
        expectedUpdatedAt: settingsQuery.data?.updatedAt,
      }),
    onSuccess: (updated) => {
      setServerError(null);
      setServerFieldErrors({});
      setSaveSuccess('Tax & GST settings saved.');
      window.setTimeout(() => setSaveSuccess(null), 2800);
      queryClient.setQueryData(['admin-tax-settings'], updated);
      invalidateTax();
    },
    onError: (err) => {
      setSaveSuccess(null);
      setServerError(err instanceof Error ? err.message : 'Failed to save tax settings.');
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
    mutationFn: () => ApiClient.post<TaxSettingsDto>('/api/v1/admin/tax/settings/reset', {}),
    onSuccess: (updated) => {
      setResetError(null);
      setResetOpen(false);
      setSaveSuccess('Tax & GST settings reset to defaults.');
      window.setTimeout(() => setSaveSuccess(null), 2800);
      queryClient.setQueryData(['admin-tax-settings'], updated);
      invalidateTax();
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

  const getFieldError = (field: string) =>
    serverFieldErrors[field] || validation.errors[field];

  const savedGstOn = Boolean(settingsQuery.data?.gstEnabled);
  const isSaving = saveMutation.isPending;
  const fieldsMuted = Boolean(values && !values.gstEnabled);

  return (
    <div className="min-h-screen bg-[#f7f7f5] pb-24 md:pb-12">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
        {/* Editorial Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#111111] sm:text-3xl">
              Tax &amp; GST Settings
            </h1>
            <p className="mt-1 text-sm text-[#5f5e61]">
              Configure GST enablement, percentage rate, inclusive/exclusive calculation, and tax
              labels.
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
              Unable to load tax settings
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
            {/* Left: General GST Configuration */}
            <section className="rounded-2xl bg-white p-5 sm:p-6 lg:col-span-7">
              <div className="flex items-start justify-between gap-3 border-b border-[#ececef] pb-4">
                <div className="flex items-start gap-2.5">
                  <Receipt className="mt-0.5 h-4 w-4 text-[#111111]" />
                  <div>
                    <h2 className="text-base font-semibold text-[#111111]">
                      General GST Configuration
                    </h2>
                    <p className="mt-0.5 text-xs text-[#5f5e61]">
                      Applied server-side to all new orders; historical orders remain unchanged.
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    savedGstOn
                      ? 'bg-[#dcfce7] text-[#166534]'
                      : 'bg-[#f3f4f5] text-[#5f5e61]'
                  }`}
                >
                  {savedGstOn ? 'GST ON' : 'GST OFF'}
                </span>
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

              {/* Toggle */}
              <div className="mt-5 flex items-center justify-between gap-4 rounded-xl bg-[#f7f7f5] px-4 py-3">
                <div>
                  <div className="text-xs font-semibold text-[#111111]">Enable GST</div>
                  <div className="text-[11px] text-[#5f5e61]">
                    When OFF, no GST is calculated or displayed in customer checkout.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={values.gstEnabled}
                  aria-label="Enable GST"
                  disabled={!canManage || isSaving}
                  onClick={() =>
                    setValues((v) => (v ? { ...v, gstEnabled: !v.gstEnabled } : v))
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                    values.gstEnabled
                      ? 'border-[#111111] bg-[#111111]'
                      : 'border-[#a1a1aa] bg-[#a1a1aa]'
                  } disabled:opacity-50`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                      values.gstEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {fieldsMuted && (
                <p className="mt-3 text-xs text-[#77777b]">Turn on GST to edit these.</p>
              )}

              {/* Fields */}
              <div
                className={`mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 ${
                  fieldsMuted ? 'opacity-55' : ''
                }`}
              >
                <div>
                  <label htmlFor="tax-rate" className="block text-xs font-medium text-[#111111]">
                    GST Percentage Rate (%)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="tax-rate"
                      type="text"
                      inputMode="decimal"
                      readOnly={fieldsMuted}
                      disabled={!canManage || isSaving}
                      value={values.gstRate}
                      onChange={(e) =>
                        setValues((v) => (v ? { ...v, gstRate: e.target.value } : v))
                      }
                      className="h-10 w-full rounded-xl bg-[#f7f7f5] pl-3 pr-8 font-mono text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#77777b]">
                      %
                    </span>
                  </div>
                  {getFieldError('gstRate') && (
                    <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('gstRate')}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="tax-method" className="block text-xs font-medium text-[#111111]">
                    Tax Calculation Method
                  </label>
                  <select
                    id="tax-method"
                    disabled={!canManage || isSaving || fieldsMuted}
                    value={values.taxMethod}
                    onChange={(e) =>
                      setValues((v) =>
                        v ? { ...v, taxMethod: e.target.value as TaxMethod } : v,
                      )
                    }
                    className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
                  >
                    <option value="exclusive">GST Exclusive (Added to subtotal)</option>
                    <option value="inclusive">GST Inclusive (Included in price)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="tax-label" className="block text-xs font-medium text-[#111111]">
                    Tax Display Label
                  </label>
                  <input
                    id="tax-label"
                    type="text"
                    readOnly={fieldsMuted}
                    disabled={!canManage || isSaving}
                    value={values.taxLabel}
                    onChange={(e) =>
                      setValues((v) => (v ? { ...v, taxLabel: e.target.value } : v))
                    }
                    placeholder="GST"
                    className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
                  />
                  {getFieldError('taxLabel') && (
                    <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('taxLabel')}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="tax-gstin" className="block text-xs font-medium text-[#111111]">
                    Business GSTIN (Optional)
                  </label>
                  <input
                    id="tax-gstin"
                    type="text"
                    readOnly={fieldsMuted}
                    disabled={!canManage || isSaving}
                    value={values.gstin}
                    onChange={(e) =>
                      setValues((v) =>
                        v ? { ...v, gstin: e.target.value.toUpperCase() } : v,
                      )
                    }
                    placeholder="E.G. 29ABCDE1234F1Z5"
                    className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-sm uppercase text-[#111111] placeholder:text-[#77777b] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111] disabled:opacity-60"
                  />
                  {getFieldError('gstin') && (
                    <p className="mt-1 text-xs text-[#991b1b]">{getFieldError('gstin')}</p>
                  )}
                </div>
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

            {/* Right: Tax Calculation Preview */}
            <section className="rounded-2xl bg-white p-5 sm:p-6 lg:col-span-5">
              <div className="flex items-center justify-between border-b border-[#ececef] pb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#111111]">
                    Tax Calculation Preview
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5f5e61]">
                    Sample ₹1,499 order with current form settings:
                  </p>
                </div>
                {previewQuery.isFetching && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#5f5e61]" />
                )}
              </div>

              <div aria-live="polite" className="mt-4 space-y-5">
                {(previewQuery.data?.samples || []).map((sample) => (
                  <div key={sample.subtotal} className="divide-y divide-[#ececef] text-xs">
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-[#5f5e61]">Subtotal</span>
                      <span className="font-mono text-[#111111]">
                        {formatTaxInr(sample.subtotal)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-[#5f5e61]">
                        {!values.gstEnabled
                          ? `${values.taxLabel || 'GST'} (Disabled)`
                          : `${values.taxLabel || 'GST'} (${values.gstRate || 0}%, ${
                              values.taxMethod === 'inclusive' ? 'included' : 'exclusive'
                            })`}
                      </span>
                      <span className="font-mono text-[#111111]">
                        {formatTaxInr(sample.taxAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5 font-semibold text-[#111111]">
                      <span>Total Payable</span>
                      <span className="font-mono">{formatTaxInr(sample.totalAmount)}</span>
                    </div>
                    {values.gstEnabled && values.taxMethod === 'inclusive' && (
                      <div className="pt-2 text-[11px] text-[#77777b]">
                        Includes {formatTaxInr(sample.taxAmount)} of {values.taxLabel || 'GST'}
                      </div>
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
        title="Reset Tax & GST Settings?"
        subtitle="This will restore the default configuration:"
        size="sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[#f7f7f5] p-3.5 text-xs text-[#111111] space-y-1">
            <div>Enable GST: Off</div>
            <div>GST Percentage Rate: 0%</div>
            <div>Tax Calculation Method: Exclusive</div>
            <div>Tax Display Label: GST · GSTIN: None</div>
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
