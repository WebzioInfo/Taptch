import React, { memo, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Package,
  RefreshCw,
  Search,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { useAdminPermissions } from '../../hooks/useAdminPermissions';
import { useDebouncedValue } from './cards/useAdminCardLookups';
import { CancelOrderModal } from './orders/CancelOrderModal';
import {
  formatCurrencyInr,
  formatOrderDate,
  formatOrderStatusLabel,
  getStatusPillClass,
} from './orders/orderLabels';
import { OrderViewModal } from './orders/OrderViewModal';
import type { AdminOrderRow, OrdersResponse } from './orders/types';
import { UpdateFulfillmentModal } from './orders/UpdateFulfillmentModal';

interface OrderTableRowProps {
  order: AdminOrderRow;
  canManage: boolean;
  onView: (order: AdminOrderRow) => void;
  onUpdate: (e: React.MouseEvent, order: AdminOrderRow) => void;
  onCancel: (e: React.MouseEvent, order: AdminOrderRow) => void;
}

const OrderTableRow = memo(function OrderTableRow({
  order,
  canManage,
  onView,
  onUpdate,
  onCancel,
}: OrderTableRowProps) {
  const cards = order.cards || [];
  const visibleCards = cards.slice(0, 3);
  const extraCards = Math.max(0, cards.length - 3);
  const normalizedStatus = (order.orderStatus || '').toUpperCase();
  const isTerminal = normalizedStatus === 'CANCELLED' || normalizedStatus === 'DELIVERED';

  return (
    <tr
      onClick={() => onView(order)}
      className="cursor-pointer transition-colors hover:bg-[#f7f7f5]"
    >
      <td className="py-4 px-4">
        <div className="font-mono text-xs font-semibold text-[#111111]">
          #{order.orderNumber}
        </div>
        <div className="mt-0.5 font-mono text-[11px] text-[#77777b]">
          {formatOrderDate(order.createdAt)}
        </div>
      </td>
      <td className="py-4 px-4">
        <div className="text-xs font-medium text-[#111111]">
          {order.customerName || order.user?.name || '—'}
        </div>
        <div className="mt-0.5 max-w-[190px] truncate font-mono text-[11px] text-[#5f5e61]">
          {order.customerEmail || order.user?.email || '—'}
        </div>
      </td>
      <td className="py-4 px-4">
        <div className="text-xs font-medium text-[#111111]">
          {order.productName || 'NFC Card'} × {order.quantity}
        </div>
        {cards.length > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {visibleCards.map((c) => (
              <span
                key={c.id}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center rounded-md bg-[#f3f4f5] px-2 py-0.5 font-mono text-[10px] text-[#111111]"
              >
                {c.cardCode || c.id.slice(0, 8)}
              </span>
            ))}
            {extraCards > 0 && (
              <span
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center rounded-md bg-[#ececef] px-2 py-0.5 font-mono text-[10px] text-[#5f5e61]"
              >
                +{extraCards} more
              </span>
            )}
          </div>
        )}
      </td>
      <td className="py-4 px-4 font-mono text-xs font-medium text-[#111111]">
        {formatCurrencyInr(order.totalAmount)}
      </td>
      <td className="py-4 px-4">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
            order.paymentStatus,
          )}`}
        >
          {formatOrderStatusLabel(order.paymentStatus)}
        </span>
      </td>
      <td className="py-4 px-4">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
            order.orderStatus,
          )}`}
        >
          {formatOrderStatusLabel(order.orderStatus)}
        </span>
      </td>
      <td className="py-4 px-4 text-right">
        <div className="inline-flex items-center justify-end gap-1.5">
          {canManage && !isTerminal && (
            <>
              <button
                type="button"
                onClick={(e) => onUpdate(e, order)}
                className="inline-flex h-8 items-center rounded-lg bg-[#111111] px-3 text-[11px] font-medium text-white transition-colors hover:bg-[#2a2a2d]"
              >
                Update
              </button>
              <button
                type="button"
                onClick={(e) => onCancel(e, order)}
                className="inline-flex h-8 items-center rounded-lg bg-[#f3f4f5] px-3 text-[11px] font-medium text-[#991b1b] transition-colors hover:bg-[#fee2e2]"
              >
                Cancel
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
});

export function AdminOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { can } = useAdminPermissions();
  const canManage = can('orders.manage');

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  const statusFilter = searchParams.get('status') || 'ALL';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [viewOrderId, setViewOrderId] = useState<string | null>(null);
  const [updateOrder, setUpdateOrder] = useState<AdminOrderRow | null>(null);
  const [cancelOrder, setCancelOrder] = useState<AdminOrderRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const updateFilterParam = useCallback(
    (updates: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(updates).forEach(([key, value]) => {
            if (!value || value === 'ALL') {
              next.delete(key);
            } else {
              next.set(key, value);
            }
          });
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    const currentQ = searchParams.get('q') || '';
    if (debouncedSearch !== currentQ) {
      updateFilterParam({ q: debouncedSearch || null, page: null });
    }
  }, [debouncedSearch, searchParams, updateFilterParam]);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery<OrdersResponse>({
    queryKey: ['admin-orders', debouncedSearch, statusFilter, page],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('q', debouncedSearch);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      params.set('page', String(page));
      return ApiClient.get<OrdersResponse>(`/api/v1/admin/orders?${params.toString()}`, {
        signal,
      });
    },
  });

  const invalidateOrders = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
    queryClient.invalidateQueries({ queryKey: ['admin-order-detail'] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['order-tracking'] });
  }, [queryClient]);

  const handleViewOrder = useCallback((order: AdminOrderRow) => {
    setViewOrderId(order.id);
  }, []);

  const handleOpenUpdate = useCallback((e: React.MouseEvent, order: AdminOrderRow) => {
    e.stopPropagation();
    setUpdateOrder(order);
  }, []);

  const handleOpenCancel = useCallback((e: React.MouseEvent, order: AdminOrderRow) => {
    e.stopPropagation();
    setCancelOrder(order);
  }, []);

  const handleClearFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 20;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== 'ALL';

  return (
        <div className="w-full">
          <div className="w-full">
            {/* Editorial Header */}
            <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[#111111] sm:text-3xl">
                  Orders
                </h1>
                <p className="mt-1 text-sm text-[#5f5e61]">
                  Manage every customer order, payment verification, shipment status, and assigned NFC
                  cards
                </p>
              </div>

              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-xs font-medium text-[#111111] transition-colors hover:bg-[#ececef] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
                Refresh Orders
              </button>
            </header>

            {/* Filter Bar */}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77777b]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search order #, customer name, email, or card code..."
                  aria-label="Search orders"
                  className="h-10 w-full rounded-xl bg-white pl-10 pr-3 text-sm text-[#111111] placeholder:text-[#77777b] focus:outline-none focus:ring-1 focus:ring-[#111111]"
                />
              </div>

              <select
                aria-label="Filter by order status"
                value={statusFilter}
                onChange={(e) => updateFilterParam({ status: e.target.value, page: null })}
                className="h-10 rounded-xl bg-white px-3 text-xs font-medium text-[#111111] focus:outline-none focus:ring-1 focus:ring-[#111111]"
              >
                <option value="ALL">All Statuses</option>
                <option value="ORDER_CONFIRMED">Confirmed</option>
                <option value="CARD_PRODUCTION">Processing</option>
                <option value="CARD_READY">Ready for Dispatch</option>
                <option value="DISPATCHED">Shipped</option>
                <option value="DELIVERED">Delivered</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            {/* Main Content Surface */}
            <div className="mt-6 overflow-hidden rounded-2xl bg-white">
              {isLoading ? (
                <div aria-live="polite" className="divide-y divide-[#ececef] p-4 sm:p-6">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="flex items-center justify-between py-4">
                      <div className="space-y-2">
                        <div className="h-3.5 w-28 animate-pulse rounded bg-[#ececef]" />
                        <div className="h-3 w-48 animate-pulse rounded bg-[#f3f4f5]" />
                      </div>
                      <div className="h-6 w-24 animate-pulse rounded-full bg-[#f3f4f5]" />
                    </div>
                  ))}
                </div>
              ) : isError ? (
                <div
                  role="alert"
                  className="flex flex-col items-center justify-center px-6 py-16 text-center"
                >
                  <AlertCircle className="h-8 w-8 text-[#991b1b]" />
                  <h2 className="mt-3 text-base font-semibold text-[#111111]">
                    Unable to load orders
                  </h2>
                  <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
                    {error instanceof Error
                      ? error.message
                      : 'An unexpected error occurred while fetching orders.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                  >
                    Try again
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                  <Package className="h-8 w-8 text-[#77777b]" />
                  <h2 className="mt-3 text-base font-semibold text-[#111111]">
                    {hasActiveFilters ? 'No matching orders' : 'No orders yet'}
                  </h2>
                  <p className="mt-1 max-w-sm text-xs text-[#5f5e61]">
                    {hasActiveFilters
                      ? 'Try adjusting your search or status filter.'
                      : 'Customer and admin-issued orders will appear here.'}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                  {/* Desktop Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[#ececef] text-[11px] font-medium uppercase tracking-wider text-[#77777b]">
                          <th className="py-3.5 px-4">Order #</th>
                          <th className="py-3.5 px-4">Customer</th>
                          <th className="py-3.5 px-4">Items &amp; Cards</th>
                          <th className="py-3.5 px-4">Amount</th>
                          <th className="py-3.5 px-4">Payment</th>
                          <th className="py-3.5 px-4">Fulfillment</th>
                          <th className="py-3.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ececef]">
                        {items.map((order) => (
                          <OrderTableRow
                            key={order.id}
                            order={order}
                            canManage={canManage}
                            onView={handleViewOrder}
                            onUpdate={handleOpenUpdate}
                            onCancel={handleOpenCancel}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Stacked List */}
                  <div className="divide-y divide-[#ececef] md:hidden">
                    {items.map((order) => {
                      const normalizedStatus = (order.orderStatus || '').toUpperCase();
                      const isTerminal =
                        normalizedStatus === 'CANCELLED' || normalizedStatus === 'DELIVERED';
                      return (
                        <div
                          key={order.id}
                          onClick={() => handleViewOrder(order)}
                          className="cursor-pointer p-4 transition-colors active:bg-[#f7f7f5]"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="font-mono text-xs font-semibold text-[#111111]">
                                #{order.orderNumber}
                              </div>
                              <div className="mt-0.5 text-xs text-[#5f5e61]">
                                {order.customerName ||
                                  order.user?.name ||
                                  order.customerEmail ||
                                  order.user?.email ||
                                  '—'}
                              </div>
                            </div>
                            <div className="font-mono text-xs font-semibold text-[#111111]">
                              {formatCurrencyInr(order.totalAmount)}
                            </div>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                                order.paymentStatus,
                              )}`}
                            >
                              {formatOrderStatusLabel(order.paymentStatus)}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                                order.orderStatus,
                              )}`}
                            >
                              {formatOrderStatusLabel(order.orderStatus)}
                            </span>
                          </div>

                          {canManage && !isTerminal && (
                            <div className="mt-3 flex items-center justify-end gap-2 border-t border-[#f3f4f5] pt-2.5">
                              <button
                                type="button"
                                onClick={(e) => handleOpenCancel(e, order)}
                                className="inline-flex h-8 items-center rounded-lg bg-[#f3f4f5] px-3 text-[11px] font-medium text-[#991b1b]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleOpenUpdate(e, order)}
                                className="inline-flex h-8 items-center rounded-lg bg-[#111111] px-3 text-[11px] font-medium text-white"
                              >
                                Update
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination */}
                  <div className="flex items-center justify-between border-t border-[#ececef] px-4 py-3.5 text-xs text-[#5f5e61]">
                    <span>
                      Page <span className="font-mono font-medium text-[#111111]">{page}</span> of{' '}
                      <span className="font-mono font-medium text-[#111111]">{totalPages}</span> (
                      {total} total)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => updateFilterParam({ page: String(page - 1) })}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#f3f4f5] px-3 font-medium text-[#111111] disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => updateFilterParam({ page: String(page + 1) })}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#f3f4f5] px-3 font-medium text-[#111111] disabled:opacity-40"
                      >
                        Next
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Modals */}
          <OrderViewModal
            orderId={viewOrderId}
            canManage={canManage}
            onClose={() => setViewOrderId(null)}
            onOpenUpdate={(order) => {
              setViewOrderId(null);
              setUpdateOrder(order);
            }}
          />

          <UpdateFulfillmentModal
            order={updateOrder}
            onClose={() => setUpdateOrder(null)}
            onUpdated={(msg) => {
              invalidateOrders();
              showToast(msg);
            }}
          />

          <CancelOrderModal
            order={cancelOrder}
            onClose={() => setCancelOrder(null)}
            onCancelled={(msg) => {
              setCancelOrder(null);
              invalidateOrders();
              showToast(msg);
            }}
          />

          {/* Bottom-center Toast */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#111111] px-4 py-2 text-xs font-medium text-white shadow-lg"
            >
              {toast}
            </div>
          )}
        </div>
        );
}
