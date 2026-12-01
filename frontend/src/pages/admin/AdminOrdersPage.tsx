import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, Truck, Package, AlertCircle, CreditCard, CheckCircle2 } from 'lucide-react';
import { ApiClient } from '../../services/api';
import { useAdminPermissions } from '../../hooks/useAdminPermissions';
import { AdminPageHeader } from '../../components/common/AdminPageHeader';
import { DataTable, type ColumnDef } from '../../components/ui/data-table';
import { Button } from '../../components/ui/button';
import { StatusBadge } from '../../components/ui/status-badge';
import {
  OrderDetailsModal,
  type OrderDetailsData,
} from '../../components/admin/OrderDetailsModal';
import { OrderStatusUpdateModal } from '../../components/admin/OrderStatusUpdateModal';
import { CARD_STATUS_LABELS, normalizeCardStatus } from '../../lib/card-status';

interface AdminOrderRow {
  id: string;
  orderNumber: string;
  material: string;
  quantity: number;
  totalAmount: number;
  currency: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod?: string;
  courierName: string | null;
  trackingNumber: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string; phoneNumber?: string | null };
  items: Array<{ id: string; productName?: string; quantity: number }>;
  assignedCards?: Array<{ id: string; cardCode: string | null; status: string }>;
}

interface OrdersResponse {
  items: AdminOrderRow[];
  total: number;
  page: number;
  pageSize: number;
}

export function AdminOrdersPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { can } = useAdminPermissions();
  const canManage = can('orders.manage');

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [fulfillTarget, setFulfillTarget] = useState<AdminOrderRow | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

    const { data, isLoading, isFetching, isError, error, refetch } = useQuery<OrdersResponse>({
      queryKey: ['admin-orders', q, orderStatusFilter, page],
      queryFn: () => {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (orderStatusFilter !== 'ALL') params.set('orderStatus', orderStatusFilter);
        params.set('page', String(page));
        params.set('pageSize', '20');
        return ApiClient.get<OrdersResponse>(`/api/v1/admin/orders?${params.toString()}`);
      },
    });

    const {
      data: detailData,
      isLoading: detailLoading,
      isError: detailIsError,
      error: detailError,
      refetch: refetchDetail,
    } = useQuery<OrderDetailsData>({
      queryKey: ['admin-order-detail', selectedOrderId],
      queryFn: () => ApiClient.get<OrderDetailsData>(`/api/v1/admin/orders/${selectedOrderId}`),
      enabled: Boolean(selectedOrderId),
    });

    const fulfillmentMutation = useMutation({
      mutationFn: (payload: {
        orderId: string;
        orderStatus: string;
        expectedCurrentStatus?: string;
        courierName?: string;
        trackingNumber?: string;
      }) =>
        ApiClient.patch(`/api/v1/admin/orders/${payload.orderId}/fulfillment`, {
          orderStatus: payload.orderStatus,
          expectedCurrentStatus: payload.expectedCurrentStatus,
          courierName: payload.courierName || undefined,
          trackingNumber: payload.trackingNumber || undefined,
        }),
      onSuccess: (_data, variables) => {
        setModalError(null);
        setActionError(null);
        setActionSuccess(`Order updated to ${variables.orderStatus}.`);
        setFulfillTarget(null);
        queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
        queryClient.invalidateQueries({ queryKey: ['admin-order-detail'] });
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      },
      onError: (err: Error) => {
        const msg = err.message || 'Failed to update order status.';
        setModalError(msg);
        setActionError(msg);
      },
    });

    const cancelMutation = useMutation({
      mutationFn: (payload: {
        orderId: string;
        reason: string;
        confirmDispatchedReturn: boolean;
        expectedCurrentStatus: string;
      }) =>
        ApiClient.post(`/api/v1/admin/orders/${payload.orderId}/cancel`, {
          reason: payload.reason,
          confirmDispatchedReturn: payload.confirmDispatchedReturn,
          expectedCurrentStatus: payload.expectedCurrentStatus,
        }),
      onSuccess: () => {
        setModalError(null);
        setActionError(null);
        setActionSuccess('Order cancelled successfully.');
        setFulfillTarget(null);
        queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
        queryClient.invalidateQueries({ queryKey: ['admin-order-detail'] });
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      },
      onError: (err: Error) => {
        const msg = err.message || 'Failed to cancel order.';
        setModalError(msg);
        setActionError(msg);
      },
    });

    const columns: ColumnDef<AdminOrderRow>[] = [
      {
        key: 'orderNumber',
        header: 'Order ID',
        render: (o) => (
          <div>
            <div className="font-mono font-semibold text-[var(--ink)]">#{o.orderNumber}</div>
            <div className="text-[11px] text-[var(--ink-muted)]">
              {new Date(o.createdAt).toLocaleDateString('en-IN')}
            </div>
          </div>
        ),
      },
      {
        key: 'customer',
        header: 'Customer',
        render: (o) => (
          <div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/admin/users?q=${encodeURIComponent(o.user?.email || '')}`);
              }}
              className="font-semibold text-[var(--ink)] hover:text-[var(--accent-text)] text-left"
            >
              {o.user?.name || 'Customer'}
            </button>
            <div className="text-[11px] text-[var(--ink-muted)]">
              {o.user?.email}
              {o.user?.phoneNumber ? ` · ${o.user.phoneNumber}` : ''}
            </div>
          </div>
        ),
      },
      {
        key: 'items',
        header: 'Items & Cards',
        render: (o) => (
          <div className="space-y-1">
            <div className="text-[var(--ink)]">
              {o.items?.length
                ? o.items.map((it) => `${it.productName || 'NFC Card'} ×${it.quantity}`).join(', ')
                : `${o.material?.toUpperCase()} ×${o.quantity}`}
            </div>
            {(o.assignedCards ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1">
                {o.assignedCards!.map((c) => {
                  const st = normalizeCardStatus(c.status);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/admin/cards?q=${encodeURIComponent(c.cardCode || c.id)}`);
                      }}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-raised)] border border-[var(--border)] font-mono text-[10px] text-[var(--ink)] hover:border-[var(--accent)]"
                      title={CARD_STATUS_LABELS[st]}
                    >
                      <CreditCard className="w-2.5 h-2.5 text-[var(--accent-text)]" />
                      {c.cardCode || c.id.slice(0, 8)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ),
      },
      {
        key: 'totalAmount',
        header: 'Amount',
        render: (o) => (
          <span className="font-semibold text-[var(--ink)] tabular-nums">
            ₹{Number(o.totalAmount || 0).toLocaleString('en-IN')}
          </span>
        ),
      },
      {
        key: 'paymentStatus',
        header: 'Payment',
        render: (o) => <StatusBadge status={o.paymentStatus} />,
      },
      {
        key: 'orderStatus',
        header: 'Shipment',
        render: (o) => <StatusBadge status={o.orderStatus} />,
      },
    ];

    return(
    <div className = "w-full px-4 md:px-6 lg:px-8 py-5 sm:py-6 space-y-5" >
        <AdminPageHeader
          title="Orders"
          subtitle="Manage every customer order, payment verification, shipment status, and assigned NFC cards"
          action={
              <Button
                variant="accent"
                size="sm"
                loading={isFetching && !isLoading}
                loadingText="Refreshing..."
                onClick={() => refetch()}
                className="min-h-[44px] md:min-h-[36px]"
              >
                Refresh Orders
              </Button>
        }
      />

              {actionSuccess && (
                <div className="p-3 rounded-[12px] bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-500 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{actionSuccess}</span>
                  </div>
                  <button type="button" onClick={() => setActionSuccess(null)} className="font-semibold">
                    Dismiss
                  </button>
                </div>
              )}

              {actionError && (
                <div className="p-3 rounded-[12px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{actionError}</span>
                  </div>
                  <button type="button" onClick={() => setActionError(null)} className="font-semibold">
                    Dismiss
                  </button>
                </div>
              )}

              {
                isError && (
                  <div className="p-4 rounded-[12px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)]">
                    {(error as Error)?.message || 'Failed to load orders.'}
                  </div>
                )
              }

              <DataTable
                columns={columns}
                data={data?.items ?? []}
                loading={isLoading}
                keyExtractor={(o) => o.id}
                searchValue={q}
                onSearchChange={(val) => {
                  setQ(val);
                  setPage(1);
                }}
                searchPlaceholder="Search order number, customer name, or email..."
                filters={[
                  {
                    key: 'orderStatus',
                    label: 'Filter by order status',
                    value: orderStatusFilter,
                    onChange: (v) => {
                      setOrderStatusFilter(v);
                      setPage(1);
                    },
                    options: [
                      { label: 'All Statuses', value: 'ALL' },
                      { label: 'Placed', value: 'ORDER_PLACED' },
                      { label: 'Confirmed', value: 'ORDER_CONFIRMED' },
                      { label: 'Processing', value: 'CARD_PRODUCTION' },
                      { label: 'Ready', value: 'CARD_READY' },
                      { label: 'Shipped', value: 'DISPATCHED' },
                      { label: 'Delivered', value: 'DELIVERED' },
                      { label: 'Cancelled', value: 'CANCELLED' },
                    ],
                  },
                ]}
                page={page}
                pageSize={data?.pageSize ?? 20}
                total={data?.total ?? 0}
                onPageChange={setPage}
                emptyIcon={<Package className="w-7 h-7" />}
                emptyTitle="No orders found"
                emptyDescription="There are no orders matching your current filters."
                rowActions={(o) => (
                  <>
                    <Button variant="secondary" size="sm" onClick={() => setSelectedOrderId(o.id)}>
                      <Eye className="w-3.5 h-3.5 mr-1" />
                      View
                    </Button>
                    {canManage && (
                      <Button
                        variant="accent"
                        size="sm"
                        onClick={() => {
                          setModalError(null);
                          setFulfillTarget(o);
                        }}
                      >
                        <Truck className="w-3.5 h-3.5 mr-1" />
                        Update
                      </Button>
                    )}
                  </>
                )}
              />

              {/* Centered Order Details Modal */}
              <OrderDetailsModal
                open={Boolean(selectedOrderId)}
                onClose={() => setSelectedOrderId(null)}
                order={detailData}
                isLoading={detailLoading}
                isError={detailIsError}
                errorMessage={(detailError as Error)?.message || null}
                onRetry={() => refetchDetail()}
                onViewCustomer={(u) => {
                  setSelectedOrderId(null);
                  const params = new URLSearchParams();
                  if (u.email) params.set('q', u.email);
                  if (u.id) params.set('userId', u.id);
                  navigate(`/admin/users?${params.toString()}`);
                }}
                onViewCard={(cardQuery) => {
                  setSelectedOrderId(null);
                  navigate(`/admin/cards?q=${encodeURIComponent(cardQuery)}`);
                }}
                onOpenFulfillment={
                  canManage && detailData
                    ? () => {
                      const target = detailData;
                      setSelectedOrderId(null);
                      setModalError(null);
                      setFulfillTarget({
                        id: target.id,
                        orderNumber: target.orderNumber,
                        material: target.material,
                        quantity: target.quantity,
                        totalAmount: target.totalAmount,
                        currency: target.currency,
                        orderStatus: target.orderStatus,
                        paymentStatus: target.paymentStatus,
                        paymentMethod: target.paymentMethod,
                        courierName: target.courierName,
                        trackingNumber: target.trackingNumber,
                        createdAt: target.createdAt,
                        user: {
                          id: target.user?.id || '',
                          name: target.user?.name || 'Customer',
                          email: target.user?.email || '',
                          phoneNumber: target.user?.phoneNumber,
                        },
                        items: (target.items ?? []).map((it) => ({
                          id: it.id,
                          productName: it.productName,
                          quantity: it.quantity,
                        })),
                        assignedCards: (target.assignedCards ?? []).map((c) => ({
                          id: c.id,
                          cardCode: c.cardCode,
                          status: c.status,
                        })),
                      });
                    }
                    : undefined
                }
              />

              {/* Sequential Order Status Update Modal */}
              <OrderStatusUpdateModal
                order={fulfillTarget}
                onClose={() => {
                  setModalError(null);
                  setFulfillTarget(null);
                }}
                onAdvanceStage={(payload) => fulfillmentMutation.mutate(payload)}
                onCancelOrder={(payload) => cancelMutation.mutate(payload)}
                isAdvancing={fulfillmentMutation.isPending}
                isCancelling={cancelMutation.isPending}
                errorMessage={modalError}
              />
            </div >
  );
  }
