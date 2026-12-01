import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, CreditCard, Loader2, RefreshCw, Truck } from 'lucide-react';
import { ApiClient } from '../services/api';
import { brandConfig } from '../config/brand';
import { NfcCardArtwork } from '../components/cards/NfcCardArtwork';
import { parseOrderSnapshotToCardDesign } from '../types/cardDesign';
import {
  formatInr,
  InlineToast,
  mapPaymentStatus,
  SkeletonLines,
  StatusDot,
} from '../components/user/UserPrimitives';

export function OrderConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [isRetryingPayment, setIsRetryingPayment] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const { data: order, isLoading, error, refetch } = useQuery({
    queryKey: ['order', id],
    queryFn: () => ApiClient.get<any>(`/api/v1/orders/${id}`),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f8f9fa] flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <SkeletonLines rows={3} />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-[#f8f9fa] flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-xl font-medium text-[#000000] mb-1">Order not found</h1>
        <p className="text-sm text-[#5f5e61] max-w-sm mb-6">
          The requested order reference could not be located or has expired.
        </p>
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard"
            className="min-h-[44px] inline-flex items-center px-6 py-2.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium"
          >
            Return to dashboard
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
  const orderRef = order.orderNumber || (order.id ? order.id.substring(0, 8).toUpperCase() : '');
  const productName =
    orderItem?.productName ||
    (order.cardMaterial === 'metal'
      ? 'Metal NFC Card'
      : order.cardMaterial === 'wood'
        ? 'Wood NFC Card'
        : 'PVC NFC Card');
  const quantity = orderItem?.quantity || order.quantity || 1;
  const totalAmount = order.totalAmount || 0;
  const payment = mapPaymentStatus(order.paymentStatus, order.paymentMethod, totalAmount);

  const handleCopyOrder = () => {
    if (!orderRef || typeof navigator === 'undefined') return;
    navigator.clipboard?.writeText(orderRef);
    setCopiedOrderId(true);
    window.setTimeout(() => setCopiedOrderId(false), 2000);
  };

  const handleRetryPayment = async () => {
    setIsRetryingPayment(true);
    setRetryError(null);
    try {
      await ApiClient.post(`/api/v1/orders/${order.id}/verify-payment`, {
        paymentMethod: order.paymentMethod || 'upi',
        simulationStatus: 'SUCCESS',
      });
      await ApiClient.put('/api/v1/journey/active', {
        stage: 'COMPLETED',
        orderId: order.id,
      });
      await refetch();
    } catch (err: any) {
      setRetryError(err?.message || 'Payment verification failed. Please try again.');
    } finally {
      setIsRetryingPayment(false);
    }
  };

  const brandWord = `${brandConfig.name.toLowerCase()}.`;
  const confirmedDesign = parseOrderSnapshotToCardDesign(orderItem || order);

  return (
      <div className="taptch-landing min-h-dvh bg-[#f8f9fa] text-[#191c1d] flex flex-col">
        {/* Slim Standalone Top Bar */}
          <header className="w-full h-16 px-[clamp(16px,4vw,32px)] lg:px-12 flex items-center justify-between gap-3">
            <Link
              to="/dashboard"
              className="text-[24px] font-medium tracking-[-0.03em] lowercase text-[#000000] shrink-0"
            >
              {brandWord}
            </Link>
            <StatusDot
              tone={payment.tone === 'red' ? 'red' : 'black'}
              label={payment.tone === 'red' ? 'PAYMENT FAILED' : 'ORDER CONFIRMED'}
            />
          </header>

            <main className="flex-1 w-full max-w-[640px] mx-auto px-[clamp(16px,4vw,32px)] py-10 sm:py-16 flex flex-col items-center">
              {/* Check Emblem with Subtle Concentric Rings */}
              <div className="relative w-24 h-24 flex items-center justify-center mb-6">
                <span className="absolute inset-0 rounded-full border border-[#e1e3e4]" />
                <span className="absolute inset-3 rounded-full border border-[#d9dadb]" />
                <div className="w-14 h-14 rounded-full bg-[#000000] text-[#ffffff] flex items-center justify-center relative z-10">
                  <Check className="w-6 h-6" strokeWidth={2.2} />
                </div>
              </div>

              <h1 className="text-[32px] sm:text-[38px] font-medium tracking-[-0.02em] text-[#000000] text-center">
                Order placed
              </h1>

              <div className="flex items-center gap-2 mt-2 text-sm text-[#191c1d]">
                <span className="font-mono font-medium">#{orderRef}</span>
                <button
                  type="button"
                  onClick={handleCopyOrder}
                  aria-label="Copy order reference"
                  className="w-8 h-8 rounded-full hover:bg-[#edeeef] flex items-center justify-center text-[#5f5e61] hover:text-[#000000] transition-colors cursor-pointer"
                >
                  {copiedOrderId ? (
                    <Check className="w-3.5 h-3.5 text-[#1F7A4D]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <p className="inline-flex items-center gap-1.5 text-xs text-[#5f5e61] mt-2 mb-8">
                <Truck className="w-3.5 h-3.5" />
                <span>Delivery in 2–4 business days via Express Priority</span>
              </p>

              {/* Primary CTA */}
              <div className="w-full max-w-xs flex flex-col items-center gap-3 mb-12">
                {payment.isPendingOnline ? (
                  <button
                    type="button"
                    onClick={handleRetryPayment}
                    disabled={isRetryingPayment}
                    className="w-full min-h-[48px] px-7 py-3.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isRetryingPayment ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CreditCard className="w-4 h-4" />
                    )}
                    <span>{isRetryingPayment ? 'Verifying…' : 'Complete payment'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate(`/profile-setup?orderId=${encodeURIComponent(order.id)}`)}
                    className="w-full min-h-[48px] px-7 py-3.5 rounded-full bg-[#000000] text-[#ffffff] text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#1c1b1c] transition-colors cursor-pointer"
                  >
                    <span>Set up my digital profile</span>
                    <span className="font-editorial-inline italic text-base">&rarr;</span>
                  </button>
                )}

                <Link
                  to="/dashboard"
                  className="text-xs text-[#5f5e61] hover:text-[#000000] transition-colors"
                >
                  I&apos;ll do this later
                </Link>

                {retryError && <p className="text-xs text-[#ba1a1a]">{retryError}</p>}
              </div>

              {/* Receipt Summary */}
              <div className="w-full border-t border-[#e1e3e4] divide-y divide-[#e1e3e4] text-sm">
                <div className="py-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {confirmedDesign && (
                      <NfcCardArtwork side="front" design={confirmedDesign} size="xs" className="shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-[#000000] wrap-anywhere">{productName}</p>
                      <p className="text-xs text-[#5f5e61] mt-0.5">
                        Qty {quantity} &middot; Custom artwork
                      </p>
                    </div>
                  </div>
                      <span className="font-medium text-[#000000] tabular-nums shrink-0">
                        {formatInr(orderItem?.unitPrice ? orderItem.unitPrice * quantity : totalAmount)}
                      </span>
                  </div>

                  <div className="py-5 flex items-start justify-between gap-6">
                    <span className="text-[#5f5e61] shrink-0">Shipping address</span>
                      <span className="text-right text-[#191c1d] min-w-0 wrap-anywhere">
                        {[
                          shipping.addressLine1,
                          shipping.city,
                          shipping.state,
                          shipping.pincode,
                        ]
                          .filter(Boolean)
                          .join(', ') || 'On file'}
                      </span>
                  </div>

                  <div className="py-5 flex items-center justify-between gap-4">
                    <span className="text-[#5f5e61]">Payment</span>
                    <StatusDot
                      tone={payment.tone}
                      label={`${payment.label}${order.paymentMethod ? ` (${order.paymentMethod})` : ''}`}
                    />
                  </div>

                  <div className="py-5 flex items-baseline justify-between gap-4">
                    <span className="text-[#5f5e61]">Total amount</span>
                    <span className="text-xl font-semibold text-[#000000] tabular-nums">
                      {formatInr(totalAmount)}
                    </span>
                  </div>
                </div>

                {/* Bottom Navigation Links */}
                <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs text-[#5f5e61]">
                  <Link to="/dashboard" className="hover:text-[#000000] transition-colors">
                    Go to dashboard
                  </Link>
                  <span>&middot;</span>
                  <Link to={`/orders/${order.id}/track`} className="hover:text-[#000000] transition-colors">
                    Track order
                  </Link>
                  <span>&middot;</span>
                  <Link to="/studio" className="hover:text-[#000000] transition-colors">
                    Design another card
                  </Link>
                </div>
            </main>

            <InlineToast visible={copiedOrderId} message="Order reference copied" />
          </div>
          );
}
