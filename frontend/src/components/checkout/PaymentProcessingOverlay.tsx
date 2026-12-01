import React from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  RefreshCw,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand';
import { Button } from '@/components/ui/button';

export type PaymentUiState =
  | 'IDLE'
  | 'PREPARING_PAYMENT'
  | 'OPENING_CHECKOUT'
  | 'VERIFYING_PAYMENT'
  | 'PAYMENT_PROCESSING'
  | 'UNCERTAIN_TIMEOUT'
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_CANCELLED';

interface PaymentProcessingOverlayProps {
  state: PaymentUiState;
  orderNumber?: string | null;
  amountInr?: number | null;
  errorMessage?: string | null;
  onRetryPayment: () => void;
  onCheckStatus: () => void;
  onReturnToCheckout: () => void;
}

export function PaymentProcessingOverlay({
  state,
  orderNumber,
  amountInr,
  errorMessage,
  onRetryPayment,
  onCheckStatus,
  onReturnToCheckout,
}: PaymentProcessingOverlayProps) {
  if (state === 'IDLE') return null;

  const isLoading =
    state === 'PREPARING_PAYMENT' ||
    state === 'OPENING_CHECKOUT' ||
    state === 'VERIFYING_PAYMENT' ||
    state === 'PAYMENT_PROCESSING';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Payment processing status"
      className="fixed inset-0 z-[100] bg-[#0c0c0d]/60 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-6"
    >
      <div className="w-full md:w-[min(520px,calc(100%-32px))] rounded-t-[28px] md:rounded-[28px] bg-[#f3f4f5] p-6 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-h-[90dvh] overflow-y-auto shadow-[0_24px_60px_-12px_rgba(12,12,13,0.3)] text-center space-y-5 text-[#191c1d]">
        <div className="flex items-center justify-center gap-2">
          <BrandLogo variant="symbol" className="w-6 h-6" />
          <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#5f5e61] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#000000]" />
            Secure Payment
          </span>
        </div>

        {(orderNumber || amountInr) && (
          <div className="px-4 py-3 rounded-2xl bg-[#ffffff] flex items-center justify-between gap-3 text-xs">
            <span className="text-[#5f5e61] font-mono wrap-anywhere">
              {orderNumber ? `Order #${orderNumber}` : 'Order'}
            </span>
            {amountInr !== undefined && amountInr !== null && (
              <span className="font-medium text-[#000000] tabular-nums shrink-0">
                ₹{Number(amountInr).toLocaleString('en-IN')}
              </span>
            )}
          </div>
        )}

        <div className="py-2 flex flex-col items-center space-y-3">
          {isLoading && (
            <div className="w-12 h-12 rounded-full bg-[#e7e8e9] flex items-center justify-center">
              <Loader2 className="w-5 h-5 text-[#000000] animate-spin" />
            </div>
          )}

          {state === 'PAYMENT_SUCCESS' && (
            <div className="w-12 h-12 rounded-full bg-[#1F7A4D]/12 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-[#1F7A4D]" />
            </div>
          )}

          {state === 'UNCERTAIN_TIMEOUT' && (
            <div className="w-12 h-12 rounded-full bg-[#B45309]/12 flex items-center justify-center">
              <Clock className="w-6 h-6 text-[#B45309]" />
            </div>
          )}

          {(state === 'PAYMENT_FAILED' || state === 'PAYMENT_CANCELLED') && (
            <div className="w-12 h-12 rounded-full bg-[#ba1a1a]/12 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-[#ba1a1a]" />
            </div>
          )}

          <h2 className="text-lg font-medium tracking-[-0.01em] text-[#000000]">
            {state === 'PREPARING_PAYMENT' && 'Preparing your secure payment...'}
            {state === 'OPENING_CHECKOUT' && 'Opening secure Razorpay checkout...'}
            {state === 'VERIFYING_PAYMENT' && 'Verifying your payment...'}
            {state === 'PAYMENT_PROCESSING' &&
              'Your payment is being processed. Please do not close this page.'}
            {state === 'UNCERTAIN_TIMEOUT' && 'Payment Confirmation Pending'}
            {state === 'PAYMENT_SUCCESS' && 'Payment verified successfully!'}
            {state === 'PAYMENT_FAILED' && "We couldn't confirm your payment."}
            {state === 'PAYMENT_CANCELLED' && 'Payment was cancelled.'}
          </h2>

          <p className="text-xs text-gray-600 leading-relaxed max-w-sm">
            {state === 'PREPARING_PAYMENT' &&
              'Creating your verified Razorpay payment session on our server.'}
            {state === 'OPENING_CHECKOUT' &&
              'Complete your payment in the Razorpay checkout window.'}
            {state === 'VERIFYING_PAYMENT' &&
              'Confirming payment capture and updating your order.'}
            {state === 'PAYMENT_PROCESSING' &&
              'Waiting for bank/UPI confirmation from Razorpay.'}
            {state === 'UNCERTAIN_TIMEOUT' &&
              'Your payment status is still being confirmed. Please check again shortly. Do not make another payment until the current transaction is resolved.'}
            {state === 'PAYMENT_SUCCESS' &&
              'Redirecting you to your order confirmation...'}
            {state === 'PAYMENT_FAILED' &&
              (errorMessage || 'Your payment was not captured. You can safely retry payment for this order.')}
            {state === 'PAYMENT_CANCELLED' &&
              (errorMessage || 'Checkout was closed before completing payment. You can retry anytime.')}
          </p>
        </div>

        {/* Action buttons for recoverable states */}
        {state === 'UNCERTAIN_TIMEOUT' && (
          <div className="flex flex-col gap-2.5 pt-2">
            <Button
              type="button"
              onClick={onCheckStatus}
              className="w-full min-h-[48px] rounded-full bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff] font-medium text-sm"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Check Payment Status
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={onReturnToCheckout}
              className="w-full min-h-[44px] rounded-full bg-[#e7e8e9] hover:bg-[#e1e3e4] text-[#000000] font-medium text-sm border-0"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Return to Checkout
            </Button>
          </div>
        )}

        {(state === 'PAYMENT_FAILED' || state === 'PAYMENT_CANCELLED') && (
          <div className="flex flex-col gap-2.5 pt-2">
            <Button
              type="button"
              onClick={onRetryPayment}
              className="w-full min-h-[48px] rounded-full bg-[#000000] hover:bg-[#1c1b1c] text-[#ffffff] font-medium text-sm"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Retry Payment
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={onReturnToCheckout}
              className="w-full min-h-[44px] rounded-full bg-[#e7e8e9] hover:bg-[#e1e3e4] text-[#000000] font-medium text-sm border-0"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Return to Checkout
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
