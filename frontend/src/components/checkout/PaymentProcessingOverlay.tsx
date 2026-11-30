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
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-gray-200 shadow-2xl p-6 sm:p-8 text-center space-y-5 text-zinc-900">
        <div className="flex items-center justify-center gap-2">
          <BrandLogo variant="symbol" className="w-7 h-7" />
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Secure Payment
          </span>
        </div>

        {(orderNumber || amountInr) && (
          <div className="px-3.5 py-2 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between text-xs">
            <span className="text-gray-500 font-mono">
              {orderNumber ? `Order #${orderNumber}` : 'Order'}
            </span>
            {amountInr !== undefined && amountInr !== null && (
              <span className="font-bold text-zinc-900 tabular-nums">
                ₹{Number(amountInr).toLocaleString('en-IN')}
              </span>
            )}
          </div>
        )}

        <div className="py-2 flex flex-col items-center space-y-3">
          {isLoading && (
            <div className="w-12 h-12 rounded-full bg-orange-50 border border-orange-200 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-[#FF6A00] animate-spin" />
            </div>
          )}

          {state === 'PAYMENT_SUCCESS' && (
            <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            </div>
          )}

          {state === 'UNCERTAIN_TIMEOUT' && (
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center">
              <Clock className="w-6 h-6 text-amber-600" />
            </div>
          )}

          {(state === 'PAYMENT_FAILED' || state === 'PAYMENT_CANCELLED') && (
            <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-red-600" />
            </div>
          )}

          <h2 className="text-base font-bold text-zinc-900">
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
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              onClick={onCheckStatus}
              className="w-full min-h-[42px] bg-[#FF6A00] hover:bg-[#e55f00] text-white font-semibold text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
              Check Payment Status
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={onReturnToCheckout}
              className="w-full min-h-[40px] text-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
              Return to Checkout
            </Button>
          </div>
        )}

        {(state === 'PAYMENT_FAILED' || state === 'PAYMENT_CANCELLED') && (
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              onClick={onRetryPayment}
              className="w-full min-h-[42px] bg-[#FF6A00] hover:bg-[#e55f00] text-white font-semibold text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
              Retry Payment
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={onReturnToCheckout}
              className="w-full min-h-[40px] text-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
              Return to Checkout
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
