import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Receipt,
  RefreshCw,
  RotateCw,
  X,
  XCircle,
} from 'lucide-react';
import { ApiClient } from '../services/api';
import { brandConfig } from '../config/brand';
import { CardPreview } from '../components/cards/CardPreview';
import { NfcCardArtwork } from '../components/cards/NfcCardArtwork';
import { parseOrderSnapshotToCardDesign } from '../types/cardDesign';
import { DesignAssistanceButton } from '../components/common/DesignAssistanceButton';
import { InvoicePreviewModal } from '../components/orders/InvoicePreviewModal';
import { buildOrderDesignAssistanceMessage } from '../utils/whatsappAssistance';
import {
  formatInr,
  InlineToast,
  mapOrderStatus,
  mapPaymentStatus,
  SkeletonLines,
  StatusDot,
} from '../components/user/UserPrimitives';

const TIMELINE_STEPS = [
  { key: 'ORDER_CONFIRMED', label: 'Confirmed', desc: 'Order verified & queued for production' },
  { key: 'CARD_PRODUCTION', label: 'Processing', desc: 'NFC card personalization & encoding' },
  { key: 'CARD_READY', label: 'Ready for Dispatch', desc: 'Quality checked & packed for pickup' },
  { key: 'DISPATCHED', label: 'Shipped', desc: 'In transit with express courier partner' },
  { key: 'DELIVERED', label: 'Delivered', desc: 'Delivered to your address' },
];

const CANCELLATION_ELIGIBLE_STATUSES = new Set([
  'ORDER_PLACED',
  'PAYMENT_PENDING',
  'ORDER_CONFIRMED',
  'DESIGN_REVIEW',
  'ON_HOLD',
  'PACKED',
]);

const SHIPPED_OR_DELIVERED_STATUSES = new Set([
  'SHIPPED',
  'DISPATCHED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]);

const CANCELLATION_REASONS = [
  'Ordered by mistake.',
  'Changed my mind.',
  'Found a better alternative.',
  'Incorrect product selected.',
  'Delivery taking too long.',
  'Duplicate order.',
  'Other.',
] as const;

export function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [cardSide, setCardSide] = useState<'front' | 'back'>('front');
  const [copiedWaybill, setCopiedWaybill] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelNote, setCancelNote] = useState<string>('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshToast, setRefreshToast] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const {
    data: order,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['order', 'track', id],
    queryFn: () => ApiClient.get<any>(`/api/v1/orders/${id}`),
    enabled: Boolean(id),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const st = mapOrderStatus((query.state.data as any)?.orderStatus);
      return st.isCancelled || st.step >= 5 ? false : 30_000;
    },
    refetchIntervalInBackground: false,
  });

  const cancelMutation = useMutation({
    mutationFn: (payload: { reason: string; note?: string }) =>
      ApiClient.post<any>(`/api/v1/orders/${id}/cancel`, payload),
    onSuccess: (updatedOrder) => {
      queryClient.setQueryData(['order', 'track', id], updatedOrder);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setCancelModalOpen(false);
      setCancelError(null);
      setCancelReason('');
      setCancelNote('');
    },
    onError: (err: any) => {
      setCancelError(err?.message || 'Unable to cancel this order. Please try again.');
    },
  });

  if (isLoading) {
    return (
      <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-10">
        <SkeletonLines rows={4} />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-20 text-center">
        <h1 className="text-xl font-medium text-[#202C3F] mb-1">Order not found</h1>
        <p className="text-sm text-[#3B475B] mb-6">
          The requested order could not be located. Please check your order history.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link
            to="/orders"
            className="min-h-[44px] inline-flex items-center px-6 py-2.5 rounded-full bg-[#202C3F] text-[#ffffff] text-sm font-medium"
          >
            Back to orders
          </Link>
          <button
            type="button"
            onClick={() => refetch()}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#e7e8e9] text-[#202C3F] text-sm font-medium cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  const shipping = order.shippingAddress || {};
  const orderItem = order.items && order.items.length > 0 ? order.items[0] : null;
  const orderNum =
    order.orderNumber || (order.id ? order.id.substring(0, 8).toUpperCase() : '');
  const statusHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];

  const frontUrl =
    orderItem?.previewFrontUrl ||
    orderItem?.designPreviewUrl ||
    orderItem?.previewUrl ||
    order.previewFrontUrl ||
    order.previewUrl ||
    '';
  const backUrl =
    orderItem?.previewBackUrl ||
    orderItem?.backPreviewUrl ||
    order.previewBackUrl ||
    order.backPreviewUrl ||
    '';

  let frontJson = '';
  let backJson = '';
  let designSnapshotName = '';
  if (orderItem?.designSnapshotJson) {
    try {
      const snap = JSON.parse(orderItem.designSnapshotJson);
      frontJson = snap.frontCanvasJson || '';
      backJson = snap.backCanvasJson || '';
      designSnapshotName = snap.name || '';
    } catch {
      // ignore invalid JSON
    }
  }

  const orderDesign = parseOrderSnapshotToCardDesign(orderItem || order);

  const productName =
    orderItem?.productName ||
    designSnapshotName ||
    (order.cardMaterial === 'metal'
      ? 'Metal NFC Card'
      : order.cardMaterial === 'wood'
        ? 'Wood NFC Card'
        : 'PVC NFC Card');

  const variantLabel =
    orderItem?.variantName ||
    (order.cardMaterial === 'metal'
      ? 'Metal finish'
      : order.cardMaterial === 'wood'
        ? 'Natural wood'
        : 'Matte PVC');

  const fulfillment = mapOrderStatus(order.orderStatus);
  const currentTimelineIndex = Math.max(0, fulfillment.step - 1);

  const findStageDate = (stepIndex: number) => {
    if (fulfillment.isCancelled || stepIndex > currentTimelineIndex) return null;
    if (stepIndex === 0) {
      const h = statusHistory.find((it: any) =>
        ['ORDER_CONFIRMED', 'CONFIRMED'].includes(String(it.status || '').toUpperCase()),
      );
      return h?.createdAt ? new Date(h.createdAt) : order.createdAt ? new Date(order.createdAt) : null;
    }
    if (stepIndex === 1) {
      const h = statusHistory.find((it: any) =>
        ['CARD_PRODUCTION', 'PROCESSING', 'DESIGN_REVIEW', 'PACKED'].includes(
          String(it.status || '').toUpperCase(),
        ),
      );
      return h?.createdAt ? new Date(h.createdAt) : null;
    }
    if (stepIndex === 2) {
      const h = statusHistory.find((it: any) =>
        ['CARD_READY', 'READY_FOR_DISPATCH'].includes(String(it.status || '').toUpperCase()),
      );
      return h?.createdAt ? new Date(h.createdAt) : null;
    }
    if (stepIndex === 3) {
      const h = statusHistory.find((it: any) =>
        ['DISPATCHED', 'SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(
          String(it.status || '').toUpperCase(),
        ),
      );
      return h?.createdAt ? new Date(h.createdAt) : null;
    }
    if (stepIndex === 4) {
      const h = statusHistory.find(
        (it: any) => String(it.status || '').toUpperCase() === 'DELIVERED',
      );
      return h?.createdAt ? new Date(h.createdAt) : null;
    }
    return null;
  };

  const formatStepDate = (d: Date | null) => {
    if (!d) return '';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleCopyWaybill = () => {
    if (!order.trackingNumber || typeof navigator === 'undefined') return;
    navigator.clipboard?.writeText(order.trackingNumber);
    setCopiedWaybill(true);
    window.setTimeout(() => setCopiedWaybill(false), 2000);
  };

  const unitPrice =
    orderItem?.unitPrice ||
    (order.cardMaterial === 'metal' ? 2499 : order.cardMaterial === 'wood' ? 1999 : 1499);
  const quantity = orderItem?.quantity || order.quantity || 1;
  const subtotal = unitPrice * quantity;
  const shippingCost = order.shippingCost !== undefined ? order.shippingCost : 0;
  const taxAmount =
    order.taxAmount !== undefined ? order.taxAmount : Math.round(subtotal * 0.18);
  const totalAmount = order.totalAmount || subtotal + shippingCost + taxAmount;

  const payment = mapPaymentStatus(order.paymentStatus, order.paymentMethod, totalAmount);
  const currentOrderStatusUpper = String(order.orderStatus || '').toUpperCase();
  const isCancelled = currentOrderStatusUpper === 'CANCELLED' || fulfillment.isCancelled;
  const isShippedOrDelivered = SHIPPED_OR_DELIVERED_STATUSES.has(currentOrderStatusUpper);
  const isEligibleForCancellation =
    !isCancelled &&
    !isShippedOrDelivered &&
    CANCELLATION_ELIGIBLE_STATUSES.has(currentOrderStatusUpper);

  const refundStatusUpper = String(order.refundStatus || order.refund?.status || '').toUpperCase();
  const isPaidOrder =
    String(order.paymentStatus || '').toUpperCase() === 'PAID' ||
    String(order.paymentStatus || '').toUpperCase() === 'REFUNDED' ||
    Number(order.refundAmount || 0) > 0 ||
    ['PENDING', 'PROCESSING', 'PROCESSED', 'FAILED'].includes(refundStatusUpper);
  const isCodOrder = String(order.paymentMethod || '').toLowerCase() === 'cod';
  const refundRefId = order.razorpayRefundId || order.refund?.gatewayRefundId || null;
  const refundInitiatedDate = order.refundInitiatedAt || order.refund?.initiatedAt || order.cancelledAt;

  const formatFullDateTime = (d?: string | Date | null) => {
    if (!d) return '—';
    const parsed = new Date(d);
    if (Number.isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelReason) {
      setCancelError('Please select a cancellation reason.');
      return;
    }
    if (cancelReason === 'Other.' && !cancelNote.trim()) {
      setCancelError('Please provide an explanation for cancelling this order.');
      return;
    }
    setCancelError(null);
    cancelMutation.mutate({
      reason: cancelReason,
      note: cancelReason === 'Other.' ? cancelNote.trim() : undefined,
    });
  };

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const [res] = await Promise.all([
        refetch({ throwOnError: true }),
        queryClient.invalidateQueries({ queryKey: ['orders', 'my'], refetchType: 'active' }),
      ]);
      if (res?.isError) {
        throw new Error('Failed to refresh order.');
      }
      setRefreshToast({ kind: 'success', text: 'Order updated' });
      window.setTimeout(() => setRefreshToast(null), 3000);
    } catch (err: any) {
      setRefreshToast({
        kind: 'error',
        text: err?.message || 'Failed to refresh order. Showing last loaded data.',
      });
      window.setTimeout(() => setRefreshToast(null), 4000);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="w-full max-w-[1160px] mx-auto px-[clamp(16px,4vw,32px)] lg:px-12 py-6 sm:py-10 pb-28 md:pb-12">
      {/* Back + Order Title */}
      <div className="mb-8">
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-sm text-[#3B475B] hover:text-[#202C3F] transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to orders</span>
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="text-[28px] sm:text-[34px] font-medium tracking-[-0.02em] text-[#202C3F] tabular-nums wrap-anywhere">
              Order #{orderNum}
            </h1>
            <StatusDot tone={fulfillment.tone} label={fulfillment.label} />
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              aria-label="Refresh order"
              className="w-11 h-11 rounded-full bg-[#E5E7EB] hover:bg-[#DCE2EA] disabled:opacity-60 flex items-center justify-center text-[#202C3F] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            {isEligibleForCancellation && (
              <button
                type="button"
                onClick={() => {
                  setCancelError(null);
                  setCancelModalOpen(true);
                }}
                className="min-h-[40px] px-4 py-2 rounded-full border border-[#ba1a1a]/30 bg-[#ffffff] hover:bg-[#fef2f2] text-xs font-medium text-[#ba1a1a] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Cancel Order</span>
              </button>
            )}
          </div>
        </div>

        {refreshToast && (
          <div
            role="status"
            className={`mt-4 rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${refreshToast.kind === 'error'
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

        {isShippedOrDelivered && (
          <p className="mt-3 text-xs text-[#3B475B]">
            Your order has already been shipped and can no longer be cancelled.
          </p>
        )}
      </div>

      {/* Cancellation Confirmation & Refund Status (shown when order is cancelled) */}
      {isCancelled && (
        <div className="mb-10 space-y-4">
          <div className="rounded-2xl border border-[#DCE2EA] bg-[#ffffff] p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#202C3F] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-medium text-[#202C3F]">
                  Order Cancelled Successfully
                </h2>
                <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div>
                    <dt className="text-[#3B475B]">Order number</dt>
                    <dd className="text-[#202C3F] font-medium mt-0.5">#{orderNum}</dd>
                  </div>
                  <div>
                    <dt className="text-[#3B475B]">Cancellation date</dt>
                    <dd className="text-[#202C3F] font-medium mt-0.5">
                      {formatFullDateTime(order.cancelledAt || order.updatedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#3B475B]">Cancellation reason</dt>
                    <dd className="text-[#202C3F] font-medium mt-0.5 break-words">
                      {order.cancellationReason || 'Cancelled by customer'}
                      {order.cancellationNote ? ` — ${order.cancellationNote}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#3B475B]">Status</dt>
                    <dd className="text-[#ba1a1a] font-medium mt-0.5">Cancelled</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>

          {isPaidOrder ? (
            <div className="rounded-2xl border border-[#DCE2EA] bg-[#ffffff] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="text-base font-medium text-[#202C3F]">Refund Information</h2>
                <StatusDot
                  tone={
                    refundStatusUpper === 'PROCESSED'
                      ? 'green'
                      : refundStatusUpper === 'FAILED'
                        ? 'red'
                        : 'amber'
                  }
                  label={
                    refundStatusUpper === 'PROCESSED'
                      ? 'Refund completed'
                      : refundStatusUpper === 'FAILED'
                        ? 'Refund failed'
                        : 'Refund processing'
                  }
                />
              </div>

              <p className="text-xs text-[#46464a] mb-4">
                {refundStatusUpper === 'PROCESSED'
                  ? 'Your refund has been successfully processed.'
                  : refundStatusUpper === 'FAILED'
                    ? "We couldn't complete your refund automatically. Our support team will assist you."
                    : 'Your refund has been initiated successfully. Credit timing depends on your bank or payment provider and typically takes 5–7 business days.'}
              </p>

              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs pt-3 border-t border-[#DCE2EA]">
                <div>
                  <dt className="text-[#3B475B]">Original payment amount</dt>
                  <dd className="text-[#202C3F] font-medium mt-0.5 tabular-nums">
                    {formatInr(totalAmount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#3B475B]">Refund amount</dt>
                  <dd className="text-[#202C3F] font-medium mt-0.5 tabular-nums">
                    {formatInr(order.refundAmount ?? totalAmount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#3B475B]">Refund method</dt>
                  <dd className="text-[#202C3F] font-medium mt-0.5">
                    {order.refundMethod || 'Original payment method'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#3B475B]">Razorpay refund reference</dt>
                  <dd className="text-[#202C3F] font-mono font-medium mt-0.5 break-all">
                    {refundRefId || 'Pending assignment'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#3B475B]">Refund status</dt>
                  <dd className="text-[#202C3F] font-medium mt-0.5">
                    {refundStatusUpper === 'PROCESSED'
                      ? 'Completed'
                      : refundStatusUpper === 'FAILED'
                        ? 'Failed'
                        : 'Processing'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#3B475B]">Refund initiation date</dt>
                  <dd className="text-[#202C3F] font-medium mt-0.5">
                    {formatFullDateTime(refundInitiatedDate)}
                  </dd>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <dt className="text-[#3B475B]">Expected credit timeframe</dt>
                  <dd className="text-[#202C3F] font-medium mt-0.5">
                    {refundStatusUpper === 'PROCESSED'
                      ? 'Processed by Razorpay (bank posting times may vary)'
                      : refundStatusUpper === 'FAILED'
                        ? 'Pending support assistance'
                        : 'Typically 5–7 business days, subject to your bank or payment provider'}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#DCE2EA] bg-[#ffffff] px-5 py-4 text-xs text-[#46464a]">
              {isCodOrder
                ? 'Your order has been cancelled. No payment refund is required.'
                : 'Your order has been cancelled. No payment was captured, so no refund is required.'}
            </div>
          )}
        </div>
      )}

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left: Card Preview + Timeline */}
        <div className="lg:col-span-7 min-w-0 space-y-12">
          {/* Card Preview Block */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-5">
                {(['front', 'back'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setCardSide(side)}
                    className={`relative pb-1.5 text-sm font-medium capitalize cursor-pointer ${cardSide === side ? 'text-[#202C3F]' : 'text-[#3B475B]'
                      }`}
                  >
                    {side}
                    {cardSide === side && (
                      <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#202C3F]" />
                    )}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setCardSide((s) => (s === 'front' ? 'back' : 'front'))}
                className="inline-flex items-center gap-1.5 text-xs text-[#3B475B] hover:text-[#202C3F] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Flip to {cardSide === 'front' ? 'back' : 'front'}</span>
              </button>
            </div>

            <div className="py-4 sm:py-6 flex items-center justify-center">
              <div className="w-full max-w-[380px]">
                {orderDesign ? (
                  <NfcCardArtwork
                    side={cardSide}
                    design={orderDesign}
                    size="full"
                    allowFlip={true}
                    showFlipHint={true}
                    onFlip={setCardSide}
                  />
                ) : (
                  <CardPreview
                    frontUrl={frontUrl}
                    backUrl={backUrl}
                    frontJson={frontJson}
                    backJson={backJson}
                    side={cardSide}
                    className="w-full shadow-[0_24px_48px_-16px_rgba(12,12,13,0.22)]"
                  />
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 mt-4 text-xs text-[#3B475B]">
              <span className="wrap-anywhere min-w-0">
                {productName} &middot; {variantLabel}
              </span>
              <DesignAssistanceButton
                message={buildOrderDesignAssistanceMessage({
                  orderId: orderNum,
                  productName,
                  variantName: variantLabel,
                })}
              />
            </div>
          </div>

          {/* Order Status Timeline */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-medium text-[#202C3F]">Order status</h2>
              <span className="text-xs text-[#3B475B] tabular-nums">
                Step {Math.min(4, currentTimelineIndex + 1)} of 4
              </span>
            </div>

            <div className="space-y-6">
              {TIMELINE_STEPS.map((step, idx) => {
                const isDone = idx <= currentTimelineIndex && !fulfillment.isCancelled;
                const stepDate = findStageDate(idx);
                return (
                  <div key={step.key} className="flex items-start gap-4">
                    <div className="flex flex-col items-center pt-1">
                      <span
                        className={`w-3 h-3 rounded-full shrink-0 ${isDone ? 'bg-[#202C3F]' : 'bg-[#d9dadb]'
                          }`}
                      />
                      {idx < TIMELINE_STEPS.length - 1 && (
                        <span
                          className={`w-[1.5px] h-10 mt-1.5 ${idx < currentTimelineIndex ? 'bg-[#202C3F]' : 'bg-[#DCE2EA]'
                            }`}
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p
                          className={`text-sm font-medium ${isDone ? 'text-[#202C3F]' : 'text-[#3B475B]'
                            }`}
                        >
                          {step.label}
                        </p>
                        {stepDate && (
                          <span className="text-xs text-[#3B475B] tabular-nums">
                            {formatStepDate(stepDate)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#3B475B] mt-0.5">{step.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Courier Waybill if shipped */}
            {order.trackingNumber && (
              <div className="mt-8 pt-6 border-t border-[#DCE2EA] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-label-caps text-[10px] uppercase tracking-[0.12em] text-[#3B475B]">
                    Tracking number
                  </p>
                  <p className="text-sm font-mono text-[#202C3F] mt-0.5">
                    {order.trackingNumber}
                    {order.courierName ? ` · ${order.courierName}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyWaybill}
                    className="min-h-[40px] px-4 rounded-full bg-[#E5E7EB] hover:bg-[#DCE2EA] text-xs font-medium text-[#202C3F] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                  {order.trackingUrl && (
                    <a
                      href={order.trackingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[40px] px-4 rounded-full bg-[#202C3F] text-[#ffffff] text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <span>Track courier</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Price & Payment, Delivery Address, Digital Profile, Invoice */}
        <div className="lg:col-span-5 space-y-10">
          {/* Price & Payment */}
          <div>
            <h2 className="text-base font-medium text-[#202C3F] mb-4">Price &amp; payment</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#3B475B]">Product</dt>
                <dd className="text-[#202C3F] font-medium text-right">{productName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#3B475B]">Finish</dt>
                <dd className="text-[#202C3F] text-right">{variantLabel}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#3B475B]">Quantity</dt>
                <dd className="text-[#202C3F] tabular-nums">{quantity}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#3B475B]">Unit price</dt>
                <dd className="text-[#202C3F] tabular-nums">{formatInr(unitPrice)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#3B475B]">Shipping</dt>
                <dd className="text-[#202C3F] tabular-nums">
                  {shippingCost === 0 ? 'Free' : formatInr(shippingCost)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[#3B475B]">GST (18%)</dt>
                <dd className="text-[#202C3F] tabular-nums">{formatInr(taxAmount)}</dd>
              </div>

              <div className="pt-3 border-t border-[#DCE2EA] flex justify-between items-baseline gap-4">
                <dt className="text-base font-medium text-[#202C3F]">Total</dt>
                <dd className="text-xl font-semibold text-[#202C3F] tabular-nums">
                  {formatInr(totalAmount)}
                </dd>
              </div>

              <div className="flex justify-between gap-4 pt-2">
                <dt className="text-[#3B475B]">Payment mode</dt>
                <dd className="text-[#202C3F] uppercase text-xs font-medium">
                  {order.paymentMethod || 'Online'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 items-center">
                <dt className="text-[#3B475B]">Payment status</dt>
                <dd>
                  <StatusDot tone={payment.tone} label={payment.label} />
                </dd>
              </div>
            </dl>

            {payment.isPendingOnline && (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => navigate(`/checkout?orderId=${encodeURIComponent(order.id)}`)}
                  className="w-full min-h-[44px] py-3 px-6 rounded-full bg-[#202C3F] text-[#ffffff] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Pay now &middot; {formatInr(totalAmount)}</span>
                </button>
              </div>
            )}
          </div>

          {/* Delivery Address */}
          <div className="pt-6 border-t border-[#DCE2EA]">
            <h2 className="text-base font-medium text-[#202C3F] mb-3">Delivery address</h2>
            <div className="text-sm text-[#46464a] space-y-1">
              <p className="font-medium text-[#202C3F]">{shipping.fullName || 'Customer'}</p>
              {shipping.phone && <p>{shipping.phone}</p>}
              <p>
                {[shipping.addressLine1, shipping.addressLine2].filter(Boolean).join(', ')}
              </p>
              <p>
                {[shipping.city, shipping.state, shipping.pincode].filter(Boolean).join(', ')}
              </p>
            </div>
          </div>

          {/* Digital Profile */}
          <div className="pt-6 border-t border-[#DCE2EA] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-medium text-[#202C3F]">Digital profile</h2>
              <p className="text-xs text-[#3B475B] mt-0.5">
                {order.profile?.displayName
                  ? `${order.profile.displayName} (/${order.profile.slug})`
                  : 'No profile attached yet.'}
              </p>
            </div>
            <Link
              to="/dashboard/my-nfc-cards"
              className="min-h-[40px] px-5 rounded-full bg-[#E5E7EB] hover:bg-[#DCE2EA] text-xs font-medium text-[#202C3F] inline-flex items-center"
            >
              {order.profile ? 'Manage card' : 'Attach profile'}
            </Link>
          </div>

          {/* Invoice */}
          <div className="pt-2">
            <button
              type="button"
              disabled={isCancelled && !order.invoiceNumber}
              title={
                isCancelled && !order.invoiceNumber
                  ? 'Invoice not available for cancelled orders'
                  : 'View tax invoice'
              }
              onClick={() => setInvoiceModalOpen(true)}
              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#E5E7EB] hover:bg-[#DCE2EA] disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium text-[#202C3F] inline-flex items-center gap-2 cursor-pointer"
            >
              <Receipt className="w-4 h-4" />
              <span>View tax invoice</span>
            </button>
            {isCancelled && !order.invoiceNumber && (
              <p className="mt-1.5 text-[11px] text-[#3B475B]">
                Invoice not available for cancelled orders
              </p>
            )}
          </div>

          <InvoicePreviewModal
            open={invoiceModalOpen}
            orderId={order.id}
            orderNumber={orderNum}
            onClose={() => setInvoiceModalOpen(false)}
          />
        </div>
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      {payment.isPendingOnline && (
        <div className="md:hidden fixed bottom-16 left-0 right-0 z-40 bg-[#F3F4F6]/95 backdrop-blur-md border-t border-[#DCE2EA] px-5 py-3">
          <button
            type="button"
            onClick={() => navigate(`/checkout?orderId=${encodeURIComponent(order.id)}`)}
            className="w-full min-h-[44px] rounded-full bg-[#202C3F] text-[#ffffff] text-sm font-medium"
          >
            Pay now &middot; {formatInr(totalAmount)}
          </button>
        </div>
      )}

      <InlineToast visible={copiedWaybill} message="Tracking number copied" />

      {/* Cancel Order Confirmation Modal */}
      {cancelModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-order-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#ffffff] border border-[#DCE2EA] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DCE2EA] flex items-center justify-between">
              <h2 id="cancel-order-modal-title" className="text-base font-medium text-[#202C3F]">
                Why do you want to cancel this order?
              </h2>
              <button
                type="button"
                onClick={() => !cancelMutation.isPending && setCancelModalOpen(false)}
                className="p-1.5 rounded-full text-[#3B475B] hover:text-[#202C3F] hover:bg-[#E5E7EB] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancel} className="p-6 space-y-5">
              {/* Order Summary */}
              <div className="rounded-xl bg-[#F3F4F6] border border-[#DCE2EA] p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-[#3B475B]">Order number</span>
                  <span className="font-medium text-[#202C3F]">#{orderNum}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#3B475B]">Product</span>
                  <span className="font-medium text-[#202C3F] text-right">{productName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#3B475B]">Quantity</span>
                  <span className="font-medium text-[#202C3F] tabular-nums">{quantity}</span>
                </div>
                <div className="flex justify-between gap-2 pt-1.5 border-t border-[#DCE2EA]">
                  <span className="text-[#3B475B]">Total amount</span>
                  <span className="font-semibold text-[#202C3F] tabular-nums">
                    {formatInr(totalAmount)}
                  </span>
                </div>
              </div>

              {/* Reason Options */}
              <div className="space-y-2">
                {CANCELLATION_REASONS.map((option) => (
                  <label
                    key={option}
                    className={`flex items-center gap-3 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${cancelReason === option
                      ? 'border-[#202C3F] bg-[#F3F4F6] text-[#202C3F] font-medium'
                      : 'border-[#DCE2EA] text-[#46464a] hover:bg-[#F3F4F6]'
                      }`}
                  >
                    <input
                      type="radio"
                      name="cancelReason"
                      value={option}
                      checked={cancelReason === option}
                      onChange={() => {
                        setCancelReason(option);
                        setCancelError(null);
                      }}
                      className="accent-[#202C3F]"
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>

              {cancelReason === 'Other.' && (
                <div>
                  <label className="block text-xs font-medium text-[#202C3F] mb-1.5">
                    Please explain <span className="text-[#ba1a1a]">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={cancelNote}
                    onChange={(e) => {
                      setCancelNote(e.target.value);
                      setCancelError(null);
                    }}
                    placeholder="Tell us why you are cancelling..."
                    className="w-full rounded-xl border border-[#d9dadb] px-3 py-2 text-xs text-[#202C3F] focus:outline-none focus:border-[#202C3F]"
                    required
                  />
                </div>
              )}

              {cancelError && (
                <div className="flex items-start gap-2 rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3 py-2.5 text-xs text-[#ba1a1a]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{cancelError}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={cancelMutation.isPending}
                  onClick={() => setCancelModalOpen(false)}
                  className="min-h-[42px] px-5 rounded-full bg-[#E5E7EB] hover:bg-[#DCE2EA] text-xs font-medium text-[#202C3F] cursor-pointer disabled:opacity-50"
                >
                  Keep My Order
                </button>
                <button
                  type="submit"
                  disabled={cancelMutation.isPending}
                  className="min-h-[42px] px-5 rounded-full bg-[#ba1a1a] hover:bg-[#991b1b] text-xs font-medium text-[#ffffff] cursor-pointer disabled:opacity-50"
                >
                  {cancelMutation.isPending ? 'Cancelling...' : 'Confirm Cancellation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div >
  );
}
