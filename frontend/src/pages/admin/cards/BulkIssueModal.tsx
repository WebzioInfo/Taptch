import React, { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Download, Loader2, Search, Upload, X } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import { useActiveCustomers, useAdminProducts } from './useAdminCardLookups';
import type { AdminUserOption, BulkIssueResult } from './types';

interface BulkIssueModalProps {
  open: boolean;
  onClose: () => void;
  onIssued: () => void;
}

type BulkMode = 'quantity' | 'csv';

const UID_PATTERN = /^[A-Za-z0-9:_-]{4,64}$/;

function parseUidLines(raw: string): { valid: string[]; invalid: Array<{ row: number; value: string }> } {
  const lines = raw
    .split(/[\r\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: Array<{ row: number; value: string }> = [];

  lines.forEach((line, idx) => {
    // Skip common CSV header
    if (idx === 0 && /^(chip_?uid|uid|serial)$/i.test(line)) {
      return;
    }
    const normalized = line.toUpperCase();
    if (!UID_PATTERN.test(line)) {
      invalid.push({ row: idx + 1, value: line });
      return;
    }
    if (!seen.has(normalized)) {
      seen.add(normalized);
      valid.push(line);
    }
  });

  return { valid, invalid };
}

export function BulkIssueModal({ open, onClose, onIssued }: BulkIssueModalProps) {
  const [mode, setMode] = useState<BulkMode>('quantity');
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<AdminUserOption | null>(null);
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [orderId, setOrderId] = useState('');
  const [rawUids, setRawUids] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<BulkIssueResult | null>(null);

  const productsQuery = useAdminProducts();
  const customersQuery = useActiveCustomers(customerSearch, open && !selectedCustomer && !result);

  useEffect(() => {
    if (!open) {
      setMode('quantity');
      setCustomerSearch('');
      setSelectedCustomer(null);
      setProductId('');
      setQuantity('10');
      setOrderId('');
      setRawUids('');
      setFormError(null);
      setResult(null);
    }
  }, [open]);

  const parsedUids = useMemo(() => parseUidLines(rawUids), [rawUids]);
  const parsedQty = Number.parseInt(quantity, 10);
  const qtyValid = Number.isInteger(parsedQty) && parsedQty >= 1 && parsedQty <= 200;

  const bulkMutation = useMutation({
    mutationFn: () => {
      const payload =
        mode === 'quantity'
          ? {
              userId: selectedCustomer!.id,
              productId,
              quantity: parsedQty,
              orderId: orderId.trim() || undefined,
            }
          : {
              userId: selectedCustomer!.id,
              productId,
              chipUids: parsedUids.valid,
              orderId: orderId.trim() || undefined,
            };
      return ApiClient.post<BulkIssueResult>('/api/v1/admin/cards/bulk-register', payload);
    },
    onSuccess: (data) => {
      setFormError(null);
      setResult(data);
      onIssued();
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Bulk issue failed.');
    },
  });

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawUids((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadFailedCsv = () => {
    if (!result || result.failed.length === 0) return;
    const header = 'row,chip_uid,error';
    const rows = result.failed.map(
      (f) => `${f.row},"${(f.chipUid || '').replace(/"/g, '""')}","${f.error.replace(/"/g, '""')}"`,
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bulk-issue-failed-rows.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedCustomer || !productId) {
      setFormError('Select both a customer and a product.');
      return;
    }
    if (mode === 'quantity' && !qtyValid) {
      setFormError('Quantity must be between 1 and 200.');
      return;
    }
    if (mode === 'csv') {
      if (parsedUids.invalid.length > 0) {
        setFormError('Fix or remove invalid Chip UIDs before submitting.');
        return;
      }
      if (parsedUids.valid.length === 0) {
        setFormError('Provide at least one valid Chip UID.');
        return;
      }
    }
    bulkMutation.mutate();
  };

  const products = productsQuery.data?.items || [];
  const customers = customersQuery.data?.items || [];
  const canSubmit =
    Boolean(selectedCustomer && productId) &&
    !bulkMutation.isPending &&
    (mode === 'quantity'
      ? qtyValid
      : parsedUids.valid.length > 0 && parsedUids.invalid.length === 0);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={result ? 'Bulk Issue Summary' : 'Bulk Issue NFC Cards'}
      subtitle={
        result
          ? 'Review the batch provisioning results below.'
          : 'Provision multiple NFC cards by quantity or Chip UID list.'
      }
      size="lg"
    >
      {result ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#f7f7f5] p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#77777b]">
                Issued
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono text-2xl font-semibold text-[#111111]">
                <CheckCircle2 className="h-5 w-5 text-[#166534]" />
                {result.issuedCount}
              </div>
            </div>
            <div className="rounded-xl bg-[#f7f7f5] p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#77777b]">
                Failed
              </div>
              <div className="mt-1 flex items-center gap-2 font-mono text-2xl font-semibold text-[#111111]">
                <AlertCircle
                  className={`h-5 w-5 ${result.failedCount > 0 ? 'text-[#991b1b]' : 'text-[#77777b]'}`}
                />
                {result.failedCount}
              </div>
            </div>
          </div>

          {result.failed.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#111111]">Failed rows</span>
                <button
                  type="button"
                  onClick={handleDownloadFailedCsv}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#f3f4f5] px-3 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download failed CSV
                </button>
              </div>
              <div className="max-h-40 overflow-y-auto rounded-xl bg-[#fef2f2] divide-y divide-[#fee2e2] px-3.5 py-2 text-xs text-[#991b1b]">
                {result.failed.map((f, idx) => (
                  <div key={`${f.row}-${idx}`} className="py-1.5 font-mono">
                    Row {f.row}
                    {f.chipUid ? ` (${f.chipUid})` : ''}: {f.error}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white transition-colors hover:bg-[#2a2a2d]"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Mode Switcher */}
          <div className="inline-flex rounded-xl bg-[#f3f4f5] p-1">
            <button
              type="button"
              onClick={() => setMode('quantity')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                mode === 'quantity'
                  ? 'bg-white text-[#111111] shadow-sm'
                  : 'text-[#5f5e61] hover:text-[#111111]'
              }`}
            >
              By quantity
            </button>
            <button
              type="button"
              onClick={() => setMode('csv')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                mode === 'csv'
                  ? 'bg-white text-[#111111] shadow-sm'
                  : 'text-[#5f5e61] hover:text-[#111111]'
              }`}
            >
              Chip UIDs / CSV
            </button>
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

          {bulkMutation.isPending && (
            <div aria-live="polite" className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#5f5e61]">
                <span>Provisioning NFC cards...</span>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ececef]">
                <div className="h-full w-1/2 animate-pulse rounded-full bg-[#111111]" />
              </div>
            </div>
          )}

          {/* Customer */}
          <div>
            <label
              htmlFor="bulk-customer-search"
              className="block text-xs font-medium text-[#111111]"
            >
              Customer
            </label>
            {selectedCustomer ? (
              <div className="mt-1.5 flex items-center justify-between gap-3 rounded-xl bg-[#f7f7f5] px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-[#111111]">
                    {selectedCustomer.name || 'Unnamed customer'}
                  </div>
                  <div className="truncate font-mono text-xs text-[#5f5e61]">
                    {selectedCustomer.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-medium text-[#111111] hover:bg-[#ececef]"
                >
                  <X className="h-3.5 w-3.5" />
                  Change
                </button>
              </div>
            ) : (
              <div className="mt-1.5 space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77777b]" />
                  <input
                    id="bulk-customer-search"
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search active customer by name or email..."
                    className="h-10 w-full rounded-xl bg-[#f7f7f5] pl-9 pr-3 text-sm text-[#111111] placeholder:text-[#77777b] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
                  />
                </div>
                <div className="max-h-36 overflow-y-auto rounded-xl bg-[#f7f7f5] divide-y divide-[#ececef]">
                  {customersQuery.isLoading ? (
                    <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-[#5f5e61]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Loading customers...
                    </div>
                  ) : customers.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-[#77777b]">
                      No active customers found.
                    </div>
                  ) : (
                    customers.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedCustomer(u)}
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors hover:bg-[#ececef]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-[#111111]">
                            {u.name || 'Unnamed customer'}
                          </div>
                          <div className="truncate font-mono text-[11px] text-[#5f5e61]">
                            {u.email}
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-[#111111]">Select</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Product & Order ID */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bulk-product" className="block text-xs font-medium text-[#111111]">
                Product
              </label>
              <select
                id="bulk-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              >
                <option value="">Select a product...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.material})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bulk-order-id" className="block text-xs font-medium text-[#111111]">
                Order ID (optional)
              </label>
              <input
                id="bulk-order-id"
                type="text"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder="Link to an existing order ID"
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-xs text-[#111111] placeholder:text-[#77777b] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              />
            </div>
          </div>

          {/* Mode-specific section */}
          {mode === 'quantity' ? (
            <div>
              <label htmlFor="bulk-quantity" className="block text-xs font-medium text-[#111111]">
                Quantity (1–200)
              </label>
              <input
                id="bulk-quantity"
                type="number"
                min={1}
                max={200}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              />
              {!qtyValid && (
                <p className="mt-1 text-xs text-[#991b1b]">Enter a quantity between 1 and 200.</p>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor="bulk-uids" className="block text-xs font-medium text-[#111111]">
                  Chip UIDs (one per line, or upload CSV)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#f3f4f5] px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea]">
                  <Upload className="h-3.5 w-3.5" />
                  Upload CSV
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleCsvUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <textarea
                id="bulk-uids"
                rows={5}
                value={rawUids}
                onChange={(e) => setRawUids(e.target.value)}
                placeholder={'04:A3:22:1B:8C:4F:80\n04:B1:19:3C:7A:2D:11'}
                className="w-full rounded-xl bg-[#f7f7f5] p-3 font-mono text-xs text-[#111111] placeholder:text-[#77777b] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              />
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono text-[#166534]">
                  {parsedUids.valid.length} valid unique
                </span>
                {parsedUids.invalid.length > 0 && (
                  <span className="font-mono text-[#991b1b]">
                    {parsedUids.invalid.length} invalid (fix before submitting)
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={bulkMutation.isPending}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#e8e8ea] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white transition-colors hover:bg-[#2a2a2d] disabled:opacity-40"
            >
              {bulkMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {bulkMutation.isPending ? 'Issuing...' : 'Issue Cards'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
