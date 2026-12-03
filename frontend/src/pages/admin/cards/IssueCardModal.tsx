import React, { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertCircle, Check, Copy, Loader2, Search, X } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import { resolveAdminCardUrl } from '../../../lib/card-url';
import { useActiveCustomers, useAdminProducts } from './useAdminCardLookups';
import type { AdminUserOption } from './types';

interface IssueCardModalProps {
  open: boolean;
  onClose: () => void;
  onIssued: () => void;
}

interface IssuedCardResult {
  cards: Array<{
    id: string;
    cardCode: string | null;
    nfcUrl: string | null;
    redirectToken: string | null;
  }>;
}

export function IssueCardModal({ open, onClose, onIssued }: IssueCardModalProps) {
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<AdminUserOption | null>(null);
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [chipUid, setChipUid] = useState('');
  const [orderId, setOrderId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [issuedResult, setIssuedResult] = useState<IssuedCardResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const productsQuery = useAdminProducts();
  const customersQuery = useActiveCustomers(customerSearch, open && !selectedCustomer && !issuedResult);

  const issueContextQuery = useQuery<{
    activeCardsCount?: number;
    profilesCount?: number;
  }>({
    queryKey: ['admin-card-issue-context', selectedCustomer?.id],
    enabled: open && Boolean(selectedCustomer?.id),
    staleTime: 30 * 1000,
    queryFn: () => ApiClient.get(`/api/v1/admin/cards/issue-context/${selectedCustomer!.id}`),
  });

  useEffect(() => {
    if (!open) {
      setCustomerSearch('');
      setSelectedCustomer(null);
      setProductId('');
      setQuantity('1');
      setChipUid('');
      setOrderId('');
      setFieldErrors({});
      setFormError(null);
      setIssuedResult(null);
      setCopiedId(null);
    }
  }, [open]);

  const parsedQty = Number.parseInt(quantity, 10);
  const qtyValid = Number.isInteger(parsedQty) && parsedQty >= 1 && parsedQty <= 50;

  const issueMutation = useMutation({
    mutationFn: () =>
      ApiClient.post<IssuedCardResult>('/api/v1/admin/cards/register', {
        userId: selectedCustomer!.id,
        productId,
        quantity: parsedQty,
        chipUid: chipUid.trim() || undefined,
        orderId: orderId.trim() || undefined,
      }),
    onSuccess: (data) => {
      setFieldErrors({});
      setFormError(null);
      const raw = data as unknown as {
        cards?: IssuedCardResult['cards'];
        card?: IssuedCardResult['cards'][number];
        id?: string;
        cardCode?: string | null;
        nfcUrl?: string | null;
        redirectToken?: string | null;
      };
      const cards = Array.isArray(raw?.cards)
        ? raw.cards
        : raw?.card
          ? [raw.card]
          : raw?.id
            ? [{ id: raw.id, cardCode: raw.cardCode ?? null, nfcUrl: raw.nfcUrl ?? null, redirectToken: raw.redirectToken ?? null }]
            : [];
      setIssuedResult({ cards });
      onIssued();
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Failed to issue card.');
      const details = (err as { details?: Record<string, string> })?.details;
      if (details && typeof details === 'object') {
        setFieldErrors(details);
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!selectedCustomer) nextErrors.ownerId = 'Select a customer.';
    if (!productId) nextErrors.productId = 'Select a product.';
    if (!qtyValid) nextErrors.quantity = 'Quantity must be between 1 and 50.';
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});
    setFormError(null);
    issueMutation.mutate();
  };

  const handleIssueAnother = () => {
    setIssuedResult(null);
    setQuantity('1');
    setChipUid('');
    setOrderId('');
    setFieldErrors({});
    setFormError(null);
  };

  const handleCopyUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const products = productsQuery.data?.items || [];
  const customers = customersQuery.data?.items || [];
  const canSubmit = Boolean(selectedCustomer && productId && qtyValid && !issueMutation.isPending);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={issuedResult ? 'Card Issued' : 'Issue NFC Card'}
      subtitle={
        issuedResult
          ? `${issuedResult.cards.length} card${issuedResult.cards.length === 1 ? '' : 's'} created and linked to ${selectedCustomer?.name || selectedCustomer?.email}.`
          : 'Provision one or more NFC cards for a customer.'
      }
      size="md"
    >
      {issuedResult ? (
        <div className="space-y-5">
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {issuedResult.cards.map((c) => {
              const url = c.nfcUrl || resolveAdminCardUrl(c);
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#f7f7f5] px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-medium text-[#111111]">
                      {c.cardCode || c.id}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11px] text-[#5f5e61]">
                      {url}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(c.id, url)}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-medium text-[#111111] transition-colors hover:bg-[#ececef]"
                  >
                    {copiedId === c.id ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleIssueAnother}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#e8e8ea]"
            >
              Issue another
            </button>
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

          {/* 1. Customer */}
          <div>
            <label
              htmlFor="issue-customer-search"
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
                  {issueContextQuery.data && (
                    <div className="mt-1 text-[11px] text-[#77777b]">
                      {issueContextQuery.data.activeCardsCount ?? 0} active cards ·{' '}
                      {issueContextQuery.data.profilesCount ?? 0} profiles
                    </div>
                  )}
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
                    id="issue-customer-search"
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search active customer by name or email..."
                    className="h-10 w-full rounded-xl bg-[#f7f7f5] pl-9 pr-3 text-sm text-[#111111] placeholder:text-[#77777b] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto rounded-xl bg-[#f7f7f5] divide-y divide-[#ececef]">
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
                        onClick={() => {
                          setSelectedCustomer(u);
                          setFieldErrors((prev) => ({ ...prev, ownerId: '' }));
                        }}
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
            {fieldErrors.ownerId && (
              <p className="mt-1 text-xs text-[#991b1b]">{fieldErrors.ownerId}</p>
            )}
          </div>

          {/* 2. Product (rendered once) */}
          <div>
            <label htmlFor="issue-product" className="block text-xs font-medium text-[#111111]">
              Product
            </label>
            <select
              id="issue-product"
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                setFieldErrors((prev) => ({ ...prev, productId: '' }));
              }}
              className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
            >
              <option value="">Select a product...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.material})
                </option>
              ))}
            </select>
            {fieldErrors.productId && (
              <p className="mt-1 text-xs text-[#991b1b]">{fieldErrors.productId}</p>
            )}
          </div>

          {/* 3. Quantity & 4. Chip UID (optional) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="issue-quantity" className="block text-xs font-medium text-[#111111]">
                Quantity (1–50)
              </label>
              <input
                id="issue-quantity"
                type="number"
                min={1}
                max={50}
                value={quantity}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, quantity: '' }));
                }}
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 text-sm text-[#111111] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              />
              {(!qtyValid || fieldErrors.quantity) && (
                <p className="mt-1 text-xs text-[#991b1b]">
                  {fieldErrors.quantity || 'Enter a quantity between 1 and 50.'}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="issue-chip-uid" className="block text-xs font-medium text-[#111111]">
                Chip UID (optional)
              </label>
              <input
                id="issue-chip-uid"
                type="text"
                value={chipUid}
                onChange={(e) => setChipUid(e.target.value)}
                placeholder="e.g. 04:A3:22:1B:8C:4F:80"
                className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-xs text-[#111111] placeholder:text-[#77777b] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
              />
            </div>
          </div>

          {/* 5. Order ID (optional) */}
          <div>
            <label htmlFor="issue-order-id" className="block text-xs font-medium text-[#111111]">
              Order ID (optional)
            </label>
            <input
              id="issue-order-id"
              type="text"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="Link to an existing order ID"
              className="mt-1.5 h-10 w-full rounded-xl bg-[#f7f7f5] px-3 font-mono text-xs text-[#111111] placeholder:text-[#77777b] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#111111]"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={issueMutation.isPending}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#e8e8ea] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#111111] px-5 text-xs font-medium text-white transition-colors hover:bg-[#2a2a2d] disabled:opacity-40"
            >
              {issueMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {issueMutation.isPending ? 'Issuing...' : 'Issue Card'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
