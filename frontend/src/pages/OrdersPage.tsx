import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, CreditCard, Plus, RefreshCw, Truck } from 'lucide-react';
import { ApiClient } from '../services/api';
import {
  formatInr,
  mapOrderStatus,
  mapPaymentStatus,
  SkeletonLines,
  StatusDot,
} from '../components/user/UserPrimitives';
import { brandConfig } from '../config/brand';
import { NfcCardArtwork } from '../components/cards/NfcCardArtwork';
import { parseOrderSnapshotToCardDesign } from '../types/cardDesign';

export function OrdersPage() {
  const navigate = useNavigate();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshToast, setRefreshToast] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const {
    data: rawOrders = [],
    isLoading,
    error,
    refetch,
  } = useQuery<any[]>({
    queryKey: ['orders', 'my'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/orders'),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const res = await refetch({ throwOnError: true });
      if (res?.isError) {
        throw new Error('Failed to refresh orders.');
      }
      setRefreshToast({ kind: 'success', text: 'Orders updated' });
      window.setTimeout(() => setRefreshToast(null), 3000);
    } catch (err: any) {
      setRefreshToast({
        kind: 'error',
        text: err?.message || 'Failed to refresh orders. Showing last loaded data.',
      });
      window.setTimeout(() => setRefreshToast(null), 4000);
    } finally {
      setIsRefreshing(false);
    }
  };

  const orders = Array.isArray(rawOrders) ? rawOrders : [];

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getProductName = (ord: any): string => {
    if (ord.items?.[0]?.productName) return ord.items[0].productName;
    if (ord.cardMaterial === 'metal') return 'Metal NFC Card';
    if (ord.cardMaterial === 'wood') return 'Wood NFC Card';
    return 'PVC NFC Card';
  };

  const brandWord = `${brandConfig.name.toLowerCase()}.`;

  return (
    <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-[#e1e3e4]">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-[#000000]">
            My Orders
          </h1>
          <p className="text-sm text-[#5f5e61] mt-1">
            Hardware orders and direct fulfillment activity
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            aria-label="Refresh orders"
            className="w-11 h-11 rounded-full bg-[#edeeef] hover:bg-[#e1e3e4] disabled:opacity-60 flex items-center justify-center text-[#000000] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
          <Link
            to="/studio"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium hover:bg-[#1c1b1c] transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Design new card</span>
          </Link>
        </div>
      </div>

      {refreshToast && (
        <div
          role="status"
          className={`mt-4 rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${
            refreshToast.kind === 'error'
              ? 'bg-[#ffdad6] border-[#fecaca] text-[#93000a]'
              : 'bg-[#dcfce7] border-[#bbf7d0] text-[#166534]'
          }`}
        >
          <span>{refreshToast.text}</span>
          <button
            type="button"
            onClick={() => setRefreshToast(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      {/* Content */}
      <div className="mt-2">
        {isLoading ? (
          <SkeletonLines rows={4} />
        ) : error ? (
          <div aria-live="polite" className="py-16 text-center">
            <p className="text-base font-medium text-[#000000] mb-1">
              Unable to load your orders
            </p>
            <p className="text-sm text-[#5f5e61] mb-5">
              {error instanceof Error ? error.message : 'Please try again.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#e7e8e9] text-[#000000] text-sm font-medium cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try again</span>
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="py-20 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-[#edeeef] flex items-center justify-center text-[#000000] mx-auto mb-4">
              <CreditCard className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h2 className="text-xl font-medium text-[#000000] mb-1.5">No orders yet</h2>
            <p className="text-sm text-[#5f5e61] mb-7">
              Design your custom NFC card in the studio and place your first order.
            </p>
            <Link
              to="/studio"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-7 py-3 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>Design new card</span>
            </Link>
          </div>
        ) : (
          <>
            {/* Desktop Table Header */}
            <div className="hidden md:grid grid-cols-12 gap-4 py-4 font-label-caps text-[11px] uppercase tracking-[0.12em] text-[#5f5e61] border-b border-[#e1e3e4]">
              <div className="col-span-5">Hardware item &amp; reference</div>
              <div className="col-span-2">Quantity &amp; value</div>
              <div className="col-span-2">Payment</div>
              <div className="col-span-2">Fulfillment</div>
              <div className="col-span-1 text-right">Action</div>
            </div>

            <div className="divide-y divide-[#e1e3e4]">
              {orders.map((ord) => {
                const productName = getProductName(ord);
                const orderNum =
                  ord.orderNumber || (ord.id ? ord.id.slice(0, 8).toUpperCase() : '');
                const qty = ord.items?.[0]?.quantity || ord.quantity || 1;
                const total = ord.totalAmount || 0;
                const payment = mapPaymentStatus(
                  ord.paymentStatus,
                  ord.paymentMethod,
                  total,
                );
                const fulfillment = mapOrderStatus(ord.orderStatus);
                const isShipped = fulfillment.step === 3;
                const isDarkThumb =
                  (ord.items?.[0]?.variantName || ord.cardMaterial || '')
                    .toLowerCase()
                    .includes('black');

                const ordDesign = parseOrderSnapshotToCardDesign(ord.items?.[0] || ord);

                return (
                  <div
                    key={ord.id}
                    onClick={() => navigate(`/orders/${ord.id}/track`)}
                    className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-start md:items-center cursor-pointer hover:bg-[#f3f4f5]/60 transition-colors"
                  >
                    {/* Item & Reference */}
                    <div className="md:col-span-5 flex items-center gap-4 min-w-0">
                      {ordDesign ? (
                        <NfcCardArtwork side="front" design={ordDesign} size="xs" className="shrink-0" />
                      ) : (
                        <div
                          className={`w-[68px] aspect-[1.586/1] rounded-[8px] p-2 flex flex-col justify-between shrink-0 select-none ${
                            isDarkThumb
                              ? 'bg-[#121214] text-[#ffffff]'
                              : 'bg-[#ffffff] text-[#000000] border border-[#e1e3e4]'
                          }`}
                        >
                          <span className="text-[7px] font-medium tracking-tight lowercase self-end">
                            {brandWord}
                          </span>
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm sm:text-base font-medium text-[#000000] truncate">
                          {productName}
                        </p>
                        <p className="text-xs text-[#5f5e61] mt-0.5 tabular-nums">
                          #{orderNum}
                          {ord.createdAt ? ` · ${formatDate(ord.createdAt)}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Quantity & Value */}
                    <div className="md:col-span-2 text-xs sm:text-sm text-[#191c1d] tabular-nums">
                      Qty {qty} &middot; {formatInr(total)}
                    </div>

                    {/* Payment */}
                    <div className="md:col-span-2 flex items-center gap-2 flex-wrap">
                      {payment.isPaid ? (
                        <span className="text-xs font-medium text-[#1F7A4D]">
                          &#10003; {payment.label}
                        </span>
                      ) : (
                        <span
                          className={`text-xs font-medium ${
                            payment.tone === 'amber' ? 'text-[#B45309]' : 'text-[#5f5e61]'
                          }`}
                        >
                          {payment.label}
                        </span>
                      )}
                      {payment.isPendingOnline && (
                        <Link
                          to={`/orders/${ord.id}/track`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-xs font-semibold text-[#000000] underline underline-offset-4"
                        >
                          Pay now
                        </Link>
                      )}
                    </div>

                    {/* Fulfillment */}
                    <div className="md:col-span-2">
                      <StatusDot
                        tone={fulfillment.tone}
                        label={
                          isShipped
                            ? 'Shipped — Arriving soon'
                            : fulfillment.label
                        }
                      />
                    </div>

                    {/* Action */}
                    <div className="md:col-span-1 flex md:justify-end">
                      <Link
                        to={`/orders/${ord.id}/track`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#000000] hover:opacity-70"
                      >
                        <span>{isShipped ? 'Track' : 'Details'}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#5f5e61]">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" />
                <span>Physical units are encoded with NTAG chips before dispatch.</span>
              </span>
              <span className="tabular-nums">
                Showing {orders.length} of {orders.length} orders
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
