import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Truck, RotateCcw, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { ApiClient } from '../../services/api';
import { AdminPageHeader } from '../../components/common/AdminPageHeader';
import { Button } from '../../components/ui/button';
import { StatusBadge } from '../../components/ui/status-badge';

export interface ShippingSettingsDto {
  id: string;
  shippingEnabled: boolean;
  defaultShippingCharge: number;
  freeShippingEnabled: boolean;
  freeShippingThreshold: number;
  minOrderAmount: number | null;
  maxOrderAmount: number | null;
  minShippingCharge: number;
  maxShippingCharge: number;
  updatedBy?: string | null;
  updatedByName?: string | null;
  updatedAt?: string;
}

const DEFAULT_FORM: ShippingSettingsDto = {
  id: 'default',
  shippingEnabled: true,
  defaultShippingCharge: 0,
  freeShippingEnabled: true,
  freeShippingThreshold: 0,
  minOrderAmount: null,
  maxOrderAmount: null,
  minShippingCharge: 0,
  maxShippingCharge: 0,
};

function formatIstDateTime(iso?: string): string {
  if (!iso) return 'Not yet customized (using default ₹0)';
  try {
    const d = new Date(iso);
    if (d.getTime() <= 0) return 'Default configuration';
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(d);
  } catch {
    return iso;
  }
}

export function AdminShippingPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<ShippingSettingsDto>({
    queryKey: ['admin-shipping-settings'],
    queryFn: () => ApiClient.get<ShippingSettingsDto>('/api/v1/admin/shipping/settings'),
  });

  const [shippingEnabled, setShippingEnabled] = useState(true);
  const [defaultShippingCharge, setDefaultShippingCharge] = useState('0');
  const [freeShippingEnabled, setFreeShippingEnabled] = useState(true);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState('0');
  const [minOrderAmount, setMinOrderAmount] = useState('');
  const [maxOrderAmount, setMaxOrderAmount] = useState('');
  const [minShippingCharge, setMinShippingCharge] = useState('0');
  const [maxShippingCharge, setMaxShippingCharge] = useState('0');

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const syncFormFromServer = (s: ShippingSettingsDto) => {
    setShippingEnabled(s.shippingEnabled);
    setDefaultShippingCharge(String(s.defaultShippingCharge ?? 0));
    setFreeShippingEnabled(s.freeShippingEnabled);
    setFreeShippingThreshold(String(s.freeShippingThreshold ?? 0));
    setMinOrderAmount(s.minOrderAmount != null ? String(s.minOrderAmount) : '');
    setMaxOrderAmount(s.maxOrderAmount != null ? String(s.maxOrderAmount) : '');
    setMinShippingCharge(String(s.minShippingCharge ?? 0));
    setMaxShippingCharge(String(s.maxShippingCharge ?? 0));
  };

  useEffect(() => {
    if (data) {
      syncFormFromServer(data);
    }
  }, [data]);

  const isDirty = useMemo(() => {
    const base = data || DEFAULT_FORM;
    return (
      shippingEnabled !== base.shippingEnabled ||
      defaultShippingCharge !== String(base.defaultShippingCharge ?? 0) ||
      freeShippingEnabled !== base.freeShippingEnabled ||
      freeShippingThreshold !== String(base.freeShippingThreshold ?? 0) ||
      minOrderAmount !== (base.minOrderAmount != null ? String(base.minOrderAmount) : '') ||
      maxOrderAmount !== (base.maxOrderAmount != null ? String(base.maxOrderAmount) : '') ||
      minShippingCharge !== String(base.minShippingCharge ?? 0) ||
      maxShippingCharge !== String(base.maxShippingCharge ?? 0)
    );
  }, [
    data,
    shippingEnabled,
    defaultShippingCharge,
    freeShippingEnabled,
    freeShippingThreshold,
    minOrderAmount,
    maxOrderAmount,
    minShippingCharge,
    maxShippingCharge,
  ]);

  const saveMutation = useMutation({
    mutationFn: () =>
      ApiClient.put<ShippingSettingsDto>('/api/v1/admin/shipping/settings', {
        shippingEnabled,
        defaultShippingCharge: Number(defaultShippingCharge || 0),
        freeShippingEnabled,
        freeShippingThreshold: Number(freeShippingThreshold || 0),
        minOrderAmount: minOrderAmount.trim() ? Number(minOrderAmount) : null,
        maxOrderAmount: maxOrderAmount.trim() ? Number(maxOrderAmount) : null,
        minShippingCharge: Number(minShippingCharge || 0),
        maxShippingCharge: Number(maxShippingCharge || 0),
      }),
    onSuccess: (updated) => {
      setErrorMsg(null);
      setSuccessMsg('Shipping & delivery settings saved.');
      syncFormFromServer(updated);
      queryClient.invalidateQueries({ queryKey: ['admin-shipping-settings'] });
      queryClient.invalidateQueries({ queryKey: ['shipping-settings'] });
    },
    onError: (err: any) => {
      setSuccessMsg(null);
      setErrorMsg(err?.message || 'Could not update shipping settings.');
    },
  });

  const resetMutation = useMutation({
    mutationFn: () =>
      ApiClient.post<ShippingSettingsDto>('/api/v1/admin/shipping/settings/reset', {}),
    onSuccess: (updated) => {
      setConfirmResetOpen(false);
      setErrorMsg(null);
      setSuccessMsg('Shipping settings reset to default FREE delivery (₹0).');
      syncFormFromServer(updated);
      queryClient.invalidateQueries({ queryKey: ['admin-shipping-settings'] });
      queryClient.invalidateQueries({ queryKey: ['shipping-settings'] });
    },
    onError: (err: any) => {
      setConfirmResetOpen(false);
      setErrorMsg(err?.message || 'Could not reset shipping settings.');
    },
  });

  const previewShipping = (sampleSubtotal: number) => {
    if (!shippingEnabled) return 0;
    const threshold = Number(freeShippingThreshold || 0);
    if (freeShippingEnabled && sampleSubtotal >= threshold) return 0;
    let charge = Math.max(0, Number(defaultShippingCharge || 0));
    const minC = Math.max(0, Number(minShippingCharge || 0));
    const maxC = Math.max(0, Number(maxShippingCharge || 0));
    if (minC > 0) charge = Math.max(charge, minC);
    if (maxC > 0) charge = Math.min(charge, maxC);
    return Math.round(charge);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Shipping & Delivery"
        subtitle="Manage global delivery charges, free shipping thresholds, and order limits."
        action={
          <div className="flex items-center gap-2">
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
          </div>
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
          Loading shipping settings...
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
                <Truck className="w-5 h-5 text-[#000000]" />
                <div>
                  <h2 className="text-sm font-semibold text-[#000000]">
                    General Shipping Configuration
                  </h2>
                  <p className="text-xs text-[#5f5e61]">
                    Applied server-side across checkout, Razorpay, and COD orders.
                  </p>
                </div>
              </div>
              <StatusBadge
                status={freeShippingEnabled && Number(freeShippingThreshold) === 0 ? 'active' : 'pending'}
                label={
                  !shippingEnabled || (freeShippingEnabled && Number(freeShippingThreshold) === 0)
                    ? 'FREE SHIPPING'
                    : 'CONFIGURED'
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex items-center justify-between p-3.5 rounded-xl border border-[#e1e3e4] cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-[#000000]">
                    Shipping Enabled
                  </span>
                  <span className="block text-[11px] text-[#5f5e61]">
                    When disabled, shipping is ₹0 for all orders
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={shippingEnabled}
                  onChange={(e) => setShippingEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-[#e1e3e4]"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 rounded-xl border border-[#e1e3e4] cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-[#000000]">
                    Free Shipping
                  </span>
                  <span className="block text-[11px] text-[#5f5e61]">
                    Waive shipping at or above the threshold
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={freeShippingEnabled}
                  onChange={(e) => setFreeShippingEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-[#e1e3e4]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Default Shipping Charge (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={defaultShippingCharge}
                  onChange={(e) => setDefaultShippingCharge(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Free Shipping Threshold (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!freeShippingEnabled}
                  value={freeShippingThreshold}
                  onChange={(e) => setFreeShippingThreshold(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg disabled:bg-[#f3f4f5]"
                />
                <p className="text-[11px] text-[#5f5e61] mt-1">
                  Set ₹0 with Free Shipping enabled for free delivery on all orders.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Minimum Shipping Charge (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={minShippingCharge}
                  onChange={(e) => setMinShippingCharge(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Maximum Shipping Charge (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxShippingCharge}
                  onChange={(e) => setMaxShippingCharge(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                />
                <p className="text-[11px] text-[#5f5e61] mt-1">0 means no upper cap.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Minimum Order Amount ₹ (Optional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                  placeholder="No restriction"
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#000000] mb-1">
                  Maximum Order Amount ₹ (Optional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxOrderAmount}
                  onChange={(e) => setMaxOrderAmount(e.target.value)}
                  placeholder="No restriction"
                  className="w-full px-3 py-2 text-sm border border-[#e1e3e4] rounded-lg"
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

          {/* Live Rule Preview */}
          <div className="bg-white rounded-xl border border-[#e1e3e4] p-6 space-y-4 h-fit">
            <h3 className="text-sm font-semibold text-[#000000]">Shipping Rule Preview</h3>
            <p className="text-xs text-[#5f5e61]">
              Calculated shipping fee across sample order subtotals with current form values:
            </p>
            <div className="space-y-2.5 text-xs border-t border-[#e1e3e4] pt-3">
              {[500, 1499, 2500].map((amt) => {
                const fee = previewShipping(amt);
                return (
                  <div key={amt} className="flex items-center justify-between">
                    <span className="text-[#5f5e61]">Order ₹{amt.toLocaleString('en-IN')}</span>
                    <span className={fee === 0 ? 'font-semibold text-[#1F7A4D]' : 'font-semibold text-[#000000]'}>
                      {fee === 0 ? 'FREE (₹0)' : `₹${fee}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-semibold text-[#000000]">
              Reset Shipping Settings to Defaults?
            </h3>
            <p className="text-sm text-[#5f5e61]">
              This will restore FREE delivery (₹0) for all orders and clear any minimum or maximum order restrictions.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmResetOpen(false)}>
                Cancel
              </Button>
              <Button
                disabled={resetMutation.isPending}
                onClick={() => resetMutation.mutate()}
              >
                {resetMutation.isPending ? 'Resetting...' : 'Confirm Reset'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
