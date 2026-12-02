import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ExternalLink } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Modal } from '../../../components/ui/modal';
import {
  formatCurrencyInr,
  formatOrderDate,
  formatOrderStatusLabel,
  getStatusPillClass,
} from './orderLabels';
import type { OrderDetailsData } from './types';

interface OrderViewModalProps {
  orderId: string | null;
  canManage: boolean;
  onClose: () => void;
  onOpenUpdate: (order: OrderDetailsData['order']) => void;
}

export function OrderViewModal({
  orderId,
  canManage,
  onClose,
  onOpenUpdate,
}: OrderViewModalProps) {
  const detailQuery = useQuery<Record<string, unknown>>({
    queryKey: ['admin-order-detail', orderId],
    enabled: Boolean(orderId),
    queryFn: () => ApiClient.get<Record<string, unknown>>(`/api/v1/admin/orders/${orderId}`),
  });

  const raw = detailQuery.data;
  const order = (
    raw && 'order' in raw && raw.order
      ? raw.order
      : raw && 'id' in raw
        ? raw
        : undefined
  ) as OrderDetailsData['order'] | undefined;
  const items = ((raw?.items as OrderDetailsData['items']) ||
    (order as unknown as { items?: OrderDetailsData['items'] })?.items ||
    []) as NonNullable<OrderDetailsData['items']>;
  const cards = ((raw?.cards as OrderDetailsData['cards']) ||
    (raw?.assignedCards as OrderDetailsData['cards']) ||
    []) as NonNullable<OrderDetailsData['cards']>;
  const normalizedStatus = (order?.orderStatus || '').toUpperCase();
  const canUpdateFulfillment =
    canManage &&
    Boolean(order) &&
    normalizedStatus !== 'CANCELLED' &&
    normalizedStatus !== 'DELIVERED';

  return (
    <Modal
      open={Boolean(orderId)}
      onClose={onClose}
      title={order ? `Order #${order.orderNumber}` : 'Order Details'}
      subtitle={order ? `Placed ${formatOrderDate(order.createdAt)}` : undefined}
      size="lg"
    >
      {detailQuery.isLoading ? (
        <div aria-live="polite" className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-[#f3f4f5]" />
            ))}
          </div>
          <div className="h-28 animate-pulse rounded-xl bg-[#f3f4f5]" />
          <div className="h-24 animate-pulse rounded-xl bg-[#f3f4f5]" />
        </div>
      ) : detailQuery.isError || !order ? (
        <div
          role="alert"
          aria-live="polite"
          className="flex flex-col items-center justify-center py-10 text-center"
        >
          <AlertCircle className="h-7 w-7 text-[#991b1b]" />
          <div className="mt-3 text-sm font-semibold text-[#111111]">
            Unable to load order details
          </div>
          <p className="mt-1 text-xs text-[#5f5e61]">
            {detailQuery.error instanceof Error
              ? detailQuery.error.message
              : 'An unexpected error occurred.'}
          </p>
          <button
            type="button"
            onClick={() => detailQuery.refetch()}
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#111111] px-4 text-xs font-medium text-white hover:bg-[#2a2a2d]"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="flex max-h-[72vh] flex-col">
          <div className="space-y-5 overflow-y-auto pr-1">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#f7f7f5] p-4 sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-[#77777b]">Payment</div>
                <span
                  className={`mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                    order.paymentStatus,
                  )}`}
                >
                  {formatOrderStatusLabel(order.paymentStatus)}
                </span>
              </div>
              <div>
                <div className="text-[11px] text-[#77777b]">Fulfillment</div>
                <span
                  className={`mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                    order.orderStatus,
                  )}`}
                >
                  {formatOrderStatusLabel(order.orderStatus)}
                </span>
              </div>
              <div>
                <div className="text-[11px] text-[#77777b]">Quantity</div>
                <div className="mt-1 font-mono text-sm font-semibold text-[#111111]">
                  {order.quantity}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#77777b]">Total</div>
                <div className="mt-1 font-mono text-sm font-semibold text-[#111111]">
                  {formatCurrencyInr(order.totalAmount)}
                </div>
              </div>
            </div>

            {/* Order Items & NFC Card Details */}
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77777b]">
                Order Items &amp; NFC Cards
              </h3>
              <div className="rounded-xl bg-[#f7f7f5] divide-y divide-[#ececef]">
                {items.length > 0 ? (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div>
                        <div className="font-medium text-[#111111]">{item.productName}</div>
                        {item.variantName && (
                          <div className="text-[11px] text-[#5f5e61]">{item.variantName}</div>
                        )}
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-[#111111]">
                          {item.quantity} × {formatCurrencyInr(item.unitPrice)}
                        </div>
                        <div className="text-[11px] text-[#5f5e61]">
                          {formatCurrencyInr(item.totalPrice)}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center justify-between px-4 py-3 text-xs">
                    <span className="font-medium text-[#111111]">
                      {order.productName || 'NFC Card Order'}
                    </span>
                    <span className="font-mono text-[#111111]">Qty {order.quantity}</span>
                  </div>
                )}
              </div>

              {cards.length > 0 && (
                <div className="rounded-xl bg-[#f7f7f5] p-3.5">
                  <div className="text-[11px] font-medium text-[#77777b]">
                    Allocated NFC Cards ({cards.length})
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {cards.map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 font-mono text-[11px] text-[#111111]"
                      >
                        {c.cardCode || c.id.slice(0, 8)}
                        <span className="text-[10px] text-[#77777b]">
                          · {formatOrderStatusLabel(c.status)}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Customer & Payment */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#ececef] pt-4 sm:grid-cols-2">
              <section className="space-y-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77777b]">
                    Customer
                  </h3>
                  {(order.customerEmail || order.user?.email) && (
                    <Link
                      to={`/admin/users?q=${encodeURIComponent(
                        order.customerEmail || order.user?.email || '',
                      )}`}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#111111] hover:underline"
                    >
                      View Customer
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
                <div className="text-sm font-medium text-[#111111]">
                  {order.customerName || order.user?.name || '—'}
                </div>
                <div className="font-mono text-xs text-[#5f5e61]">
                  {order.customerEmail || order.user?.email || '—'}
                </div>
                {(order.customerPhone || order.user?.phone) && (
                  <div className="font-mono text-xs text-[#5f5e61]">
                    {order.customerPhone || order.user?.phone}
                  </div>
                )}
              </section>

              <section className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77777b]">
                  Payment
                </h3>
                <div className="text-xs text-[#111111]">
                  Method: {formatOrderStatusLabel(order.paymentMethod || 'online')}
                </div>
                {order.razorpayOrderId && (
                  <div className="font-mono text-[11px] text-[#5f5e61]">
                    RZP Order: {order.razorpayOrderId}
                  </div>
                )}
                {order.razorpayPaymentId && (
                  <div className="font-mono text-[11px] text-[#5f5e61]">
                    RZP Payment: {order.razorpayPaymentId}
                  </div>
                )}
              </section>
            </div>

            {/* Shipping & Order Summary */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#ececef] pt-4 sm:grid-cols-2">
              <section className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77777b]">
                  Shipping
                </h3>
                {order.shippingAddress ? (
                  <div className="text-xs text-[#111111] space-y-0.5">
                    <div className="font-medium">{order.shippingAddress.fullName}</div>
                    <div>
                      {order.shippingAddress.line1}
                      {order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}
                    </div>
                    <div>
                      {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                      {order.shippingAddress.postalCode}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[#77777b]">No shipping address recorded.</div>
                )}
                {order.courierName && (
                  <div className="pt-1 font-mono text-[11px] text-[#5f5e61]">
                    Courier: {order.courierName}
                    {order.trackingNumber ? ` · ${order.trackingNumber}` : ''}
                  </div>
                )}
              </section>

              <section className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77777b]">
                  Order Summary
                </h3>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-[#5f5e61]">
                    <span>Subtotal</span>
                    <span className="font-mono">
                      {formatCurrencyInr(order.subtotalAmount ?? order.totalAmount)}
                    </span>
                  </div>
                  {order.taxAmount != null && (
                    <div className="flex justify-between text-[#5f5e61]">
                      <span>Tax</span>
                      <span className="font-mono">{formatCurrencyInr(order.taxAmount)}</span>
                    </div>
                  )}
                  {order.shippingAmount != null && (
                    <div className="flex justify-between text-[#5f5e61]">
                      <span>Shipping</span>
                      <span className="font-mono">{formatCurrencyInr(order.shippingAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[#ececef] pt-1 font-semibold text-[#111111]">
                    <span>Total</span>
                    <span className="font-mono">{formatCurrencyInr(order.totalAmount)}</span>
                  </div>
                </div>
              </section>
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[#ececef] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-lg bg-[#f3f4f5] px-4 text-xs font-medium text-[#111111] hover:bg-[#e8e8ea]"
            >
              Close
            </button>
            {canUpdateFulfillment && (
              <button
                type="button"
                onClick={() => onOpenUpdate(order)}
                className="inline-flex h-10 items-center rounded-lg bg-[#111111] px-5 text-xs font-medium text-white hover:bg-[#2a2a2d]"
              >
                Update Fulfillment
              </button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
