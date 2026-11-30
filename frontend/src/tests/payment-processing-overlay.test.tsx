// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  PaymentProcessingOverlay,
  type PaymentUiState,
} from '../components/checkout/PaymentProcessingOverlay';

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

describe('PaymentProcessingOverlay — All Payment UX & Recovery States', () => {
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('renders every required state message and recovery actions accurately', () => {
    const cases: Array<{ state: PaymentUiState; expectedText: string }> = [
      { state: 'PREPARING_PAYMENT', expectedText: 'Preparing your secure payment...' },
      { state: 'OPENING_CHECKOUT', expectedText: 'Opening secure Razorpay checkout...' },
      { state: 'VERIFYING_PAYMENT', expectedText: 'Verifying your payment...' },
      {
        state: 'PAYMENT_PROCESSING',
        expectedText: 'Your payment is being processed. Please do not close this page.',
      },
      {
        state: 'UNCERTAIN_TIMEOUT',
        expectedText: 'Do not make another payment until the current transaction is resolved.',
      },
      { state: 'PAYMENT_SUCCESS', expectedText: 'Payment verified successfully!' },
      { state: 'PAYMENT_FAILED', expectedText: "We couldn't confirm your payment." },
      { state: 'PAYMENT_CANCELLED', expectedText: 'Payment was cancelled.' },
    ];

    const onRetry = vi.fn();
    const onCheck = vi.fn();
    const onReturn = vi.fn();

    for (const c of cases) {
      act(() => {
        root.render(
          <PaymentProcessingOverlay
            state={c.state}
            orderNumber="ORD-TEST-1"
            amountInr={2499}
            onRetryPayment={onRetry}
            onCheckStatus={onCheck}
            onReturnToCheckout={onReturn}
          />,
        );
      });
      expect(container.textContent).toContain(c.expectedText);
    }

    // Verify Check Payment Status button on UNCERTAIN_TIMEOUT
    act(() => {
      root.render(
        <PaymentProcessingOverlay
          state="UNCERTAIN_TIMEOUT"
          orderNumber="ORD-TEST-1"
          amountInr={2499}
          onRetryPayment={onRetry}
          onCheckStatus={onCheck}
          onReturnToCheckout={onReturn}
        />,
      );
    });
    const checkBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Check Payment Status'),
    );
    expect(checkBtn).toBeTruthy();
    act(() => {
      checkBtn!.click();
    });
    expect(onCheck).toHaveBeenCalledTimes(1);

    // Verify Retry Payment button on PAYMENT_FAILED
    act(() => {
      root.render(
        <PaymentProcessingOverlay
          state="PAYMENT_FAILED"
          orderNumber="ORD-TEST-1"
          amountInr={2499}
          onRetryPayment={onRetry}
          onCheckStatus={onCheck}
          onReturnToCheckout={onReturn}
        />,
      );
    });
    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Retry Payment'),
    );
    expect(retryBtn).toBeTruthy();
    act(() => {
      retryBtn!.click();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
