import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OrderTrackingPage } from '../pages/OrderTrackingPage';

vi.mock('../components/cards/NfcCardArtwork', () => ({
  NfcCardArtwork: () => <div data-testid="nfc-artwork" />,
}));

vi.mock('../components/cards/CardPreview', () => ({
  CardPreview: () => <div data-testid="card-preview" />,
}));

describe('OrderTrackingPage — Cancellation & Refund Status UI', () => {
  let qc: QueryClient;

  beforeEach(() => {
    qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  it('shows Cancel Order button for eligible pre-production orders', () => {
    qc.setQueryData(['order', 'track', 'ord_eligible'], {
      id: 'ord_eligible',
      orderNumber: 'TAP-1001',
      orderStatus: 'ORDER_CONFIRMED',
      paymentStatus: 'PAID',
      paymentMethod: 'razorpay',
      totalAmount: 1499,
      quantity: 1,
      cardMaterial: 'pvc',
      shippingAddress: { fullName: 'Sinan' },
      statusHistory: [],
    });

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/orders/ord_eligible/track']}>
          <Routes>
            <Route path="/orders/:id/track" element={<OrderTrackingPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Cancel Order');
    expect(html).not.toContain('Order Cancelled Successfully');
  });

  it('hides Cancel Order button and shows shipped notice for SHIPPED, IN_TRANSIT, OUT_FOR_DELIVERY, and DELIVERED', () => {
    for (const status of ['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
      qc.setQueryData(['order', 'track', `ord_${status}`], {
        id: `ord_${status}`,
        orderNumber: 'TAP-1002',
        orderStatus: status,
        paymentStatus: 'PAID',
        paymentMethod: 'razorpay',
        totalAmount: 1499,
        quantity: 1,
        cardMaterial: 'pvc',
        shippingAddress: { fullName: 'Sinan' },
        statusHistory: [],
      });

      const html = renderToString(
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[`/orders/ord_${status}/track`]}>
            <Routes>
              <Route path="/orders/:id/track" element={<OrderTrackingPage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>,
      );

      expect(html).not.toContain('Cancel Order');
      expect(html).toContain('Your order has already been shipped and can no longer be cancelled.');
    }
  });

  it('shows Cancel Order button for eligible PACKED orders without shipped notice', () => {
    qc.setQueryData(['order', 'track', 'ord_packed'], {
      id: 'ord_packed',
      orderNumber: 'TAP-1005',
      orderStatus: 'PACKED',
      paymentStatus: 'PAID',
      paymentMethod: 'razorpay',
      totalAmount: 1499,
      quantity: 1,
      cardMaterial: 'pvc',
      shippingAddress: { fullName: 'Sinan' },
      statusHistory: [],
    });

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/orders/ord_packed/track']}>
          <Routes>
            <Route path="/orders/:id/track" element={<OrderTrackingPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Cancel Order');
    expect(html).not.toContain('Your order has already been shipped and can no longer be cancelled.');
  });

  it('displays cancellation confirmation and Razorpay refund details for cancelled paid orders', () => {
    qc.setQueryData(['order', 'track', 'ord_cancelled_paid'], {
      id: 'ord_cancelled_paid',
      orderNumber: 'TAP-1003',
      orderStatus: 'CANCELLED',
      paymentStatus: 'REFUNDED',
      paymentMethod: 'razorpay',
      totalAmount: 2499,
      quantity: 1,
      cardMaterial: 'metal',
      cancellationReason: 'Ordered by mistake.',
      cancelledAt: '2026-12-04T08:00:00.000Z',
      refundStatus: 'PROCESSED',
      refundAmount: 2499,
      refundMethod: 'Original payment method',
      razorpayRefundId: 'rfnd_abc123',
      refundInitiatedAt: '2026-12-04T08:00:00.000Z',
      shippingAddress: { fullName: 'Sinan' },
      statusHistory: [],
    });

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/orders/ord_cancelled_paid/track']}>
          <Routes>
            <Route path="/orders/:id/track" element={<OrderTrackingPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Order Cancelled Successfully');
    expect(html).toContain('Ordered by mistake.');
    expect(html).toContain('Refund Information');
    expect(html).toContain('rfnd_abc123');
    expect(html).toContain('Your refund has been successfully processed.');
  });

  it('displays COD cancellation message without refund section for cancelled COD orders', () => {
    qc.setQueryData(['order', 'track', 'ord_cancelled_cod'], {
      id: 'ord_cancelled_cod',
      orderNumber: 'TAP-1004',
      orderStatus: 'CANCELLED',
      paymentStatus: 'COD_PENDING',
      paymentMethod: 'cod',
      totalAmount: 1499,
      quantity: 1,
      cardMaterial: 'pvc',
      cancellationReason: 'Changed my mind.',
      cancelledAt: '2026-12-04T08:00:00.000Z',
      refundStatus: 'NOT_REQUIRED',
      refundAmount: 0,
      shippingAddress: { fullName: 'Sinan' },
      statusHistory: [],
    });

    const html = renderToString(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/orders/ord_cancelled_cod/track']}>
          <Routes>
            <Route path="/orders/:id/track" element={<OrderTrackingPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(html).toContain('Order Cancelled Successfully');
    expect(html).toContain('Your order has been cancelled. No payment refund is required.');
    expect(html).not.toContain('Refund Information');
  });
});
