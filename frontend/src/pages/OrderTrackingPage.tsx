import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Receipt,
  RefreshCw,
  RotateCw,
} from 'lucide-react';
import { ApiClient } from '../services/api';
import { brandConfig } from '../config/brand';
import { CardPreview } from '../components/cards/CardPreview';
import { NfcCardArtwork } from '../components/cards/NfcCardArtwork';
import { parseOrderSnapshotToCardDesign } from '../types/cardDesign';
import { DesignAssistanceButton } from '../components/common/DesignAssistanceButton';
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
  { key: 'CONFIRMED', label: 'Order confirmed', desc: 'Order verified & placed in production' },
  { key: 'PACKED', label: 'Packed & inspected', desc: 'NFC chip encoded & packaged' },
  { key: 'SHIPPED', label: 'Shipped', desc: 'In transit with express courier partner' },
  { key: 'DELIVERED', label: 'Delivered', desc: 'Delivered to your address' },
];

export function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [cardSide, setCardSide] = useState<'front' | 'back'>('front');
  const [copiedWaybill, setCopiedWaybill] = useState(false);

  const {
    data: order,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['order', 'track', id],
    queryFn: () => ApiClient.get<any>(`/api/v1/orders/${id}`),
    enabled: Boolean(id),
    refetchInterval: 8000,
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
        <h1 className="text-xl font-medium text-[#000000] mb-1">Order not found</h1>
        <p className="text-sm text-[#5f5e61] mb-6">
          The requested order could not be located. Please check your order history.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link
            to="/orders"
            className="min-h-[44px] inline-flex items-center px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium"
          >
            Back to orders
          </Link>
          <button
            type="button"
            onClick={() => refetch()}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#e7e8e9] text-[#000000] text-sm font-medium cursor-pointer"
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
    if (stepIndex === 0) return order.createdAt ? new Date(order.createdAt) : null;
    if (stepIndex === 1) {
      const h = statusHistory.find((it: any) =>
        ['CARD_READY', 'CARD_PRODUCTION', 'DESIGN_REVIEW', 'PACKED'].includes(it.status),
      );
      return h?.createdAt ? new Date(h.createdAt) : null;
    }
    if (stepIndex === 2) {
      const h = statusHistory.find((it: any) => ['DISPATCHED', 'SHIPPED'].includes(it.status));
      return h?.createdAt ? new Date(h.createdAt) : null;
    }
    if (stepIndex === 3) {
      const h = statusHistory.find((it: any) => it.status === 'DELIVERED');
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
  const shippingCost =
    order.shippingCost !== undefined ? order.shippingCost : subtotal >= 2000 ? 0 : 99;
  const taxAmount =
    order.taxAmount !== undefined ? order.taxAmount : Math.round(subtotal * 0.18);
  const totalAmount = order.totalAmount || subtotal + shippingCost + taxAmount;

  const payment = mapPaymentStatus(order.paymentStatus, order.paymentMethod, totalAmount);

  return (
    <div className="w-full max-w-[1160px] mx-auto px-[clamp(16px,4vw,32px)] lg:px-12 py-6 sm:py-10 pb-28 md:pb-12">
      {/* Back + Order Title */}
      <div className="mb-8">
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-sm text-[#5f5e61] hover:text-[#000000] transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to orders</span>
        </Link>

        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-[28px] sm:text-[34px] font-medium tracking-[-0.02em] text-[#000000] tabular-nums wrap-anywhere">
            Order #{orderNum}
          </h1>
          <StatusDot tone={fulfillment.tone} label={fulfillment.label} />
        </div>
      </div>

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
                    className={`relative pb-1.5 text-sm font-medium capitalize cursor-pointer ${cardSide === side ? 'text-[#000000]' : 'text-[#5f5e61]'
                      }`}
                  >
                    {side}
                    {cardSide === side && (
                      <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#000000]" />
                    )}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setCardSide((s) => (s === 'front' ? 'back' : 'front'))}
                className="inline-flex items-center gap-1.5 text-xs text-[#5f5e61] hover:text-[#000000] cursor-pointer"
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

              <div className="flex flex-wrap items-center justify-between gap-3 mt-4 text-xs text-[#5f5e61]">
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
                <h2 className="text-lg font-medium text-[#000000]">Order status</h2>
                <span className="text-xs text-[#5f5e61] tabular-nums">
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
                          className={`w-3 h-3 rounded-full shrink-0 ${isDone ? 'bg-[#000000]' : 'bg-[#d9dadb]'
                            }`}
                        />
                        {idx < TIMELINE_STEPS.length - 1 && (
                          <span
                            className={`w-[1.5px] h-10 mt-1.5 ${idx < currentTimelineIndex ? 'bg-[#000000]' : 'bg-[#e1e3e4]'
                              }`}
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p
                            className={`text-sm font-medium ${isDone ? 'text-[#000000]' : 'text-[#5f5e61]'
                              }`}
                          >
                            {step.label}
                          </p>
                          {stepDate && (
                            <span className="text-xs text-[#5f5e61] tabular-nums">
                              {formatStepDate(stepDate)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5f5e61] mt-0.5">{step.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Courier Waybill if shipped */}
              {order.trackingNumber && (
                <div className="mt-8 pt-6 border-t border-[#e1e3e4] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-label-caps text-[10px] uppercase tracking-[0.12em] text-[#5f5e61]">
                      Tracking number
                    </p>
                    <p className="text-sm font-mono text-[#000000] mt-0.5">
                      {order.trackingNumber}
                      {order.courierName ? ` · ${order.courierName}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyWaybill}
                      className="min-h-[40px] px-4 rounded-full bg-[#edeeef] hover:bg-[#e1e3e4] text-xs font-medium text-[#000000] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                    {order.trackingUrl && (
                      <a
                        href={order.trackingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[40px] px-4 rounded-full bg-[#000000] text-[#ffffff] text-xs font-medium inline-flex items-center gap-1.5"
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
              <h2 className="text-base font-medium text-[#000000] mb-4">Price &amp; payment</h2>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5f5e61]">Product</dt>
                  <dd className="text-[#000000] font-medium text-right">{productName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5f5e61]">Finish</dt>
                  <dd className="text-[#000000] text-right">{variantLabel}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5f5e61]">Quantity</dt>
                  <dd className="text-[#000000] tabular-nums">{quantity}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5f5e61]">Unit price</dt>
                  <dd className="text-[#000000] tabular-nums">{formatInr(unitPrice)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5f5e61]">Shipping</dt>
                  <dd className="text-[#000000] tabular-nums">
                    {shippingCost === 0 ? 'Free' : formatInr(shippingCost)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#5f5e61]">GST (18%)</dt>
                  <dd className="text-[#000000] tabular-nums">{formatInr(taxAmount)}</dd>
                </div>

                <div className="pt-3 border-t border-[#e1e3e4] flex justify-between items-baseline gap-4">
                  <dt className="text-base font-medium text-[#000000]">Total</dt>
                  <dd className="text-xl font-semibold text-[#000000] tabular-nums">
                    {formatInr(totalAmount)}
                  </dd>
                </div>

                <div className="flex justify-between gap-4 pt-2">
                  <dt className="text-[#5f5e61]">Payment mode</dt>
                  <dd className="text-[#000000] uppercase text-xs font-medium">
                    {order.paymentMethod || 'Online'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 items-center">
                  <dt className="text-[#5f5e61]">Payment status</dt>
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
                    className="w-full min-h-[44px] py-3 px-6 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Pay now &middot; {formatInr(totalAmount)}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Delivery Address */}
            <div className="pt-6 border-t border-[#e1e3e4]">
              <h2 className="text-base font-medium text-[#000000] mb-3">Delivery address</h2>
              <div className="text-sm text-[#46464a] space-y-1">
                <p className="font-medium text-[#000000]">{shipping.fullName || 'Customer'}</p>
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
            <div className="pt-6 border-t border-[#e1e3e4] flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-medium text-[#000000]">Digital profile</h2>
                <p className="text-xs text-[#5f5e61] mt-0.5">
                  {order.profile?.displayName
                    ? `${order.profile.displayName} (/${order.profile.slug})`
                    : 'No profile attached yet.'}
                </p>
              </div>
              <Link
                to="/dashboard/my-nfc-cards"
                className="min-h-[40px] px-5 rounded-full bg-[#edeeef] hover:bg-[#e1e3e4] text-xs font-medium text-[#000000] inline-flex items-center"
              >
                {order.profile ? 'Manage card' : 'Attach profile'}
              </Link>
            </div>

            {/* Invoice */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#edeeef] hover:bg-[#e1e3e4] text-xs font-medium text-[#000000] inline-flex items-center gap-2 cursor-pointer"
              >
                <Receipt className="w-4 h-4" />
                <span>View tax invoice</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Sticky Bottom Action Bar */}
        {payment.isPendingOnline && (
          <div className="md:hidden fixed bottom-16 left-0 right-0 z-40 bg-[#f8f9fa]/95 backdrop-blur-md border-t border-[#e1e3e4] px-5 py-3">
            <button
              type="button"
              onClick={() => navigate(`/checkout?orderId=${encodeURIComponent(order.id)}`)}
              className="w-full min-h-[44px] rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium"
            >
              Pay now &middot; {formatInr(totalAmount)}
            </button>
          </div>
        )}

        <InlineToast visible={copiedWaybill} message="Tracking number copied" />
      </div >
      );
}
