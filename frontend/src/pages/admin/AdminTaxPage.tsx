import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Receipt, RotateCcw, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { ApiClient } from '../../services/api';
import { AdminPageHeader } from '../../components/common/AdminPageHeader';
import { Button } from '../../components/ui/button';
import { StatusBadge } from '../../components/ui/status-badge';

export interface TaxSettingsDto {
  id: string;
  gstEnabled: boolean;
  gstRate: number;
  taxMethod: 'exclusive' | 'inclusive';
  taxLabel: string;
  gstin?: string | null;
  updatedBy?: string | null;
  updatedByName?: string | null;
  updatedAt?: string;
}

const DEFAULT_FORM: TaxSettingsDto = {
  id: 'default',
  gstEnabled: false,
  gstRate: 0,
  taxMethod: 'exclusive',
  taxLabel: 'GST',
  gstin: null,
};

function formatIstDateTime(iso?: string): string {
  if (!iso) return 'Default configuration (GST OFF)';
  try {
    const d = new Date(iso);
    if (d.getTime() <= 0) return 'Default configuration (GST OFF)';
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(d);
  } catch {
    return iso;
  }
}

export function AdminTaxPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<TaxSettingsDto>({
    queryKey: ['admin-tax-settings'],
    queryFn: () => ApiClient.get<TaxSettingsDto>('/api/v1/admin/tax/settings'),
  });

  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstRate, setGstRate] = useState('0');
  const [taxMethod, setTaxMethod] = useState<'exclusive' | 'inclusive'>('exclusive');
  const [taxLabel, setTaxLabel] = useState('GST');
  const [gstin, setGstin] = useState('');

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const syncFormFromServer = (s: TaxSettingsDto) => {
    setGstEnabled(Boolean(s.gstEnabled));
    setGstRate(String(s.gstRate ?? 0));
    setTaxMethod(s.taxMethod === 'inclusive' ? 'inclusive' : 'exclusive');
    setTaxLabel(s.taxLabel || 'GST');
    setGstin(s.gstin || '');
  };

  useEffect(() => {
    if (data) {
      syncFormFromServer(data);
    }
  }, [data]);

  const isDirty = useMemo(() => {
    const base = data || DEFAULT_FORM;
    return (
      gstEnabled !== Boolean(base.gstEnabled) ||
      gstRate !== String(base.gstRate ?? 0) ||
      taxMethod !== (base.taxMethod === 'inclusive' ? 'inclusive' : 'exclusive') ||
      taxLabel !== (base.taxLabel || 'GST') ||
      gstin !== (base.gstin || '')
    );
  }, [data, gstEnabled, gstRate, taxMethod, taxLabel, gstin]);

  const saveMutation = useMutation({
    mutationFn: () =>
      ApiClient.put<TaxSettingsDto>('/api/v1/admin/tax/settings', {
        gstEnabled,
        gstRate: Number(gstRate || 0),
        taxMethod,
        taxLabel: taxLabel.trim() || 'GST',
        gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
      }),
    onSuccess: (updated) => {
      setErrorMsg(null);
      setSuccessMsg('Tax & GST settings saved.');
      syncFormFromServer(updated);
      queryClient.invalidateQueries({ queryKey: ['admin-tax-settings'] });
      queryClient.invalidateQueries({ queryKey: ['tax-settings'] });
    },
    onError: (err: any) => {
      setSuccessMsg(null);
      setErrorMsg(err?.message || 'Could not update tax settings.');
    },
  });

  const resetMutation = useMutation({
    mutationFn: () =>
      ApiClient.post<TaxSettingsDto>('/api/v1/admin/tax/settings/reset', {}),
    onSuccess: (updated) => {
      setConfirmResetOpen(false);
      setErrorMsg(null);
      setSuccessMsg('Tax settings reset to defaults (GST OFF, 0%).');
      syncFormFromServer(updated);
      queryClient.invalidateQueries({ queryKey: ['admin-tax-settings'] });
      queryClient.invalidateQueries({ queryKey: ['tax-settings'] });
    },
    onError: (err: any) => {
      setConfirmResetOpen(false);
      setErrorMsg(err?.message || 'Could not reset tax settings.');
    },
  });

  const sampleSubtotal = 1499;
  const numericRate = Math.max(0, Number(gstRate || 0));
  const previewTax =
    !gstEnabled || numericRate <= 0
      ? 0
      : taxMethod === 'inclusive'
        ? Math.round((sampleSubtotal * numericRate) / (100 + numericRate))
        : Math.round((sampleSubtotal * numericRate) / 100);
  const previewTotal =
    !gstEnabled || numericRate <= 0 || taxMethod === 'inclusive'
      ? sampleSubtotal
      : sampleSubtotal + previewTax;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Tax & GST Settings"
        subtitle="Configure GST enablement, percentage rate, inclusive/exclusive calculation, and tax labels."
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setConfirmResetOpen(true)}
            className="gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Defaults
          </Button>
        }
      />

      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {successMsg}
          </span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="bg-white rounded-xl border border-[#e1e3e4] p-8 text-center text-sm text-[#5f5e61]">
          Loading tax settings...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="lg:col-span-2 bg-white rounded-xl border border-[#e1e3e4] p-6 space-y-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#e1e3e4]">
              <div className="flex items-center gap-2.5">
                <Receipt className="w-5 h-5 text-[#000000]" />
                <div>
                  <h2 className="text-sm font-semibold text-[#000000]">General GST Configuration</h2>
                  <p className="text-xs text-[#5f5e61]">
                    Applied server-side to all new orders; historical orders remain unchanged.
                  </p>
                </div>
              </div>
              <StatusBadge
                status={gstEnabled && numericRate > 0 ? 'active' : 'inactive'}
                label={gstEnabled && numericRate > 0 ? `${taxLabel} ${numericRate}%` : 'GST OFF'}
              />
            </div>

            <label className="flex items-center justify-between p-3.5 rounded-xl border border-[#e1e3e4] cursor-pointer">
              <div>
                <span className="block text-xs font-semibold text-[#000000]">Enable GST</span>
                <span className="block text-[11px] text-[#5f5e61]">
                  When OFF, no GST is calculated or displayed in customer checkout.
                </span>
              </div>
              <input
                type="checkbox"
                checked={gstEnabled}
                onChange={(e) => setGstEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-[#e1e3e4]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  GST Percentage Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={gstRate}
                  onChange={(e) => setGstRate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Tax Calculation Method
                </label>
                <select
                  value={taxMethod}
                  onChange={(e) => setTaxMethod(e.target.value as 'exclusive' | 'inclusive')}
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg bg-white"
                >
                  <option value="exclusive">GST Exclusive (Added to subtotal)</option>
                  <option value="inclusive">GST Inclusive (Extracted from price)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Tax Display Label
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={taxLabel}
                  onChange={(e) => setTaxLabel(e.target.value)}
                  placeholder="GST"
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Business GSTIN (Optional)
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="e.g. 29ABCDE1234F1Z5"
                  className="w-full px-3 py-2 text-sm font-mono uppercase border border-[#e1e3e4] rounded-lg"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#e1e3e4] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#5f5e61]">
                <p>Last updated: {formatIstDateTime(data?.updatedAt)}</p>
                {data?.updatedByName && <p>Updated by: {data.updatedByName}</p>}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={!isDirty || saveMutation.isPending}
                  onClick={() => data && syncFormFromServer(data)}
                >
                  Cancel Changes
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? 'Saving...' : 'Save Settings'}
                </Button>
              </div>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-[#e1e3e4] p-6 space-y-4 h-fit">
            <h3 className="text-sm font-semibold text-[#000000]">Tax Calculation Preview</h3>
            <p className="text-xs text-[#5f5e61]">
              Sample ₹{sampleSubtotal.toLocaleString('en-IN')} order with current form settings:
            </p>
            <div className="space-y-2.5 text-xs border-t border-[#e1e3e4] pt-3">
              <div className="flex justify-between">
                <span className="text-[#5f5e61]">Subtotal</span>
                <span className="font-medium text-[#000000] tabular-nums">
                  ₹{sampleSubtotal.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5f5e61]">
                  {taxLabel || 'GST'} ({gstEnabled ? `${numericRate}% · ${taxMethod}` : 'Disabled'})
                </span>
                <span className="font-medium text-[#000000] tabular-nums">
                  ₹{previewTax.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#e1e3e4] font-semibold text-[#000000]">
                <span>Total Payable</span>
                <span className="tabular-nums">₹{previewTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-semibold text-[#000000]">
              Reset Tax & GST Settings to Defaults?
            </h3>
            <p className="text-sm text-[#5f5e61]">
              This will disable GST (0%, Exclusive) for all future checkouts. Historical orders remain unchanged.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmResetOpen(false)}>
                Cancel
              </Button>
              <Button disabled={resetMutation.isPending} onClick={() => resetMutation.mutate()}>
                {resetMutation.isPending ? 'Resetting...' : 'Confirm Reset'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
