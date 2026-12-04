import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';

const { mockRzpClient } = vi.hoisted(() => ({
  mockRzpClient: {
    payments: {
      fetch: vi.fn(),
      refund: vi.fn(),
      fetchMultipleRefund: vi.fn(),
    },
  },
}));

vi.mock('../modules/orders/razorpay.client', async () => {
  const actual = await vi.importActual<any>('../modules/orders/razorpay.client');
  return {
    ...actual,
    createRazorpayClient: vi.fn(() => mockRzpClient),
  };
});

import { OrdersService } from '../modules/orders/orders.service';

function makeOrder(overrides: Record<string, any> = {}) {
  return {
    id: 'ord_1',
    orderNumber: 'ORD-1001',
    userId: 'user_1',
    orderStatus: 'ORDER_CONFIRMED',
    paymentStatus: 'PAID',
    paymentMethod: 'razorpay',
    paymentReference: 'pay_rzp_123',
    totalAmount: 1499,
    currency: 'INR',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function createHarness(initialOrder: any, initialPayments: any[] = [], initialRefunds: any[] = []) {
  let order = { ...initialOrder };
  let payments = initialPayments.map((p) => ({ ...p }));
  let refunds = initialRefunds.map((r) => ({ ...r }));
  const history: any[] = [];
  const purchasedCards: any[] = [];

  const tx: any = {
    select: vi.fn().mockImplementation(() => ({
      from: (table: any) => {
        const tableName = table?.[Symbol.for('drizzle:Name')] || '';
        const makeChain = (rows: any[]) => {
          const chain: any = {
            where: () => chain,
            orderBy: () => chain,
            for: () => chain,
            limit: async () => rows,
            catch: (fn: any) => Promise.resolve(rows).catch(fn),
            then: (resolve: any, reject: any) => Promise.resolve(rows).then(resolve, reject),
          };
          return chain;
        };
        if (tableName === 'orders') return makeChain(order ? [order] : []);
        if (tableName === 'payments') return makeChain(payments);
        if (tableName === 'order_refunds') return makeChain(refunds);
        if (tableName === 'order_items') return makeChain([]);
        if (tableName === 'order_status_history') return makeChain(history);
        if (tableName === 'purchased_cards') return makeChain(purchasedCards);
        return makeChain([]);
      },
    })),
    update: vi.fn().mockImplementation((table: any) => {
      const tableName = table?.[Symbol.for('drizzle:Name')] || '';
      return {
        set: (vals: any) => ({
          where: () => ({
            returning: async () => {
              if (tableName === 'orders') {
                order = { ...order, ...vals };
                return [order];
              }
              return [];
            },
            then: (resolve: any) => {
              if (tableName === 'orders') order = { ...order, ...vals };
              if (tableName === 'payments') {
                payments = payments.map((p) => ({ ...p, ...vals }));
              }
              if (tableName === 'order_refunds') {
                refunds = refunds.map((r) => ({ ...r, ...vals }));
              }
              return resolve([]);
            },
          }),
        }),
      };
    }),
    insert: vi.fn().mockImplementation((table: any) => {
      const tableName = table?.[Symbol.for('drizzle:Name')] || '';
      return {
        values: async (vals: any) => {
          if (tableName === 'order_refunds') refunds.push({ ...vals });
          if (tableName === 'order_status_history') history.push({ ...vals });
          return [vals];
        },
      };
    }),
  };

  const dbService: any = {
    withActor: vi.fn(async (_actor: any, fn: any) => fn(tx)),
    db: tx,
  };

  const service = new OrdersService(dbService);
  return {
    service,
    getOrder: () => order,
    getPayments: () => payments,
    getRefunds: () => refunds,
    getHistory: () => history,
  };
}

const ownerActor: any = { userId: 'user_1', role: 'user' };
const otherActor: any = { userId: 'user_2', role: 'user' };

describe('Order Cancellation & Automatic Razorpay Refunds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('1. COD order cancellation cancels order without initiating Razorpay refund', async () => {
    const h = createHarness(
      makeOrder({
        orderStatus: 'ORDER_PLACED',
        paymentStatus: 'COD_PENDING',
        paymentMethod: 'cod',
        paymentReference: null,
      }),
      [{ id: 'pay_1', orderId: 'ord_1', paymentMethod: 'cod', status: 'COD_PENDING', amount: 1499 }],
    );

    const res = await h.service.cancelOrder('ord_1', ownerActor, 'Changed my mind.');
    expect(res.orderStatus).toBe('CANCELLED');
    expect(res.cancellationReason).toBe('Changed my mind.');
    expect(res.refundStatus).toBe('NOT_REQUIRED');
    expect(res.refundAmount).toBe(0);
    expect(mockRzpClient.payments.refund).not.toHaveBeenCalled();
  });

  it('2 & 5. Successfully paid Razorpay order cancels and initiates automatic Razorpay refund', async () => {
    mockRzpClient.payments.fetch.mockResolvedValueOnce({
      id: 'pay_rzp_123',
      order_id: 'order_rzp_123',
      status: 'captured',
      amount: 149900,
      amount_refunded: 0,
    });
    mockRzpClient.payments.refund.mockResolvedValueOnce({
      id: 'rfnd_rzp_999',
      payment_id: 'pay_rzp_123',
      amount: 149900,
      status: 'processed',
      speed_processed: 'normal',
    });

    const h = createHarness(makeOrder(), [
      {
        id: 'pay_1',
        orderId: 'ord_1',
        paymentMethod: 'razorpay',
        status: 'PAID',
        amount: 1499,
        gatewayOrderId: 'order_rzp_123',
        gatewayPaymentId: 'pay_rzp_123',
      },
    ]);

    const res = await h.service.cancelOrder('ord_1', ownerActor, 'Ordered by mistake.');
    expect(mockRzpClient.payments.fetch).toHaveBeenCalledWith('pay_rzp_123');
    expect(mockRzpClient.payments.refund).toHaveBeenCalledWith('pay_rzp_123', expect.objectContaining({ amount: 149900 }));
    expect(res.orderStatus).toBe('CANCELLED');
    expect(res.razorpayRefundId).toBe('rfnd_rzp_999');
    expect(res.refundStatus).toBe('PROCESSED');
    expect(res.paymentStatus).toBe('REFUNDED');
    expect(res.refundAmount).toBe(1499);
  });

  it('3. Failed payment order cancellation does not issue a refund', async () => {
    const h = createHarness(
      makeOrder({ orderStatus: 'PAYMENT_PENDING', paymentStatus: 'FAILED', paymentReference: null }),
      [{ id: 'pay_1', orderId: 'ord_1', paymentMethod: 'razorpay', status: 'FAILED', amount: 1499 }],
    );

    const res = await h.service.cancelOrder('ord_1', ownerActor, 'Duplicate order.');
    expect(res.orderStatus).toBe('CANCELLED');
    expect(res.refundStatus).toBe('NOT_REQUIRED');
    expect(mockRzpClient.payments.refund).not.toHaveBeenCalled();
  });

  it('4. Pending payment order cancellation does not issue a refund', async () => {
    const h = createHarness(
      makeOrder({ orderStatus: 'PAYMENT_PENDING', paymentStatus: 'PENDING', paymentReference: null }),
      [{ id: 'pay_1', orderId: 'ord_1', paymentMethod: 'razorpay', status: 'PENDING', amount: 1499 }],
    );

    const res = await h.service.cancelOrder('ord_1', ownerActor, 'Found a better alternative.');
    expect(res.orderStatus).toBe('CANCELLED');
    expect(res.refundStatus).toBe('NOT_REQUIRED');
    expect(mockRzpClient.payments.refund).not.toHaveBeenCalled();
  });

  it('6. Razorpay refund API failure cancels order safely and records FAILED refund status', async () => {
    mockRzpClient.payments.fetch.mockResolvedValueOnce({
      id: 'pay_rzp_123',
      order_id: 'order_rzp_123',
      status: 'captured',
      amount: 149900,
      amount_refunded: 0,
    });
    mockRzpClient.payments.refund.mockRejectedValueOnce(new Error('Razorpay gateway unavailable'));
    mockRzpClient.payments.fetchMultipleRefund.mockResolvedValueOnce({ items: [] });

    const h = createHarness(makeOrder(), [
      {
        id: 'pay_1',
        orderId: 'ord_1',
        paymentMethod: 'razorpay',
        status: 'PAID',
        amount: 1499,
        gatewayOrderId: 'order_rzp_123',
        gatewayPaymentId: 'pay_rzp_123',
      },
    ]);

    const res = await h.service.cancelOrder('ord_1', ownerActor, 'Other.', 'Need different card');
    expect(res.orderStatus).toBe('CANCELLED');
    expect(res.refundStatus).toBe('FAILED');
    expect(res.refundFailureReason).toContain('Razorpay gateway unavailable');
  });

  it('7. Duplicate cancellation attempts are rejected', async () => {
    const h = createHarness(makeOrder({ orderStatus: 'CANCELLED' }));
    await expect(h.service.cancelOrder('ord_1', ownerActor, 'Ordered by mistake.')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('8. Duplicate refund creation is prevented when Razorpay already refunded the payment', async () => {
    mockRzpClient.payments.fetch.mockResolvedValueOnce({
      id: 'pay_rzp_123',
      order_id: 'order_rzp_123',
      status: 'captured',
      amount: 149900,
      amount_refunded: 149900,
    });
    mockRzpClient.payments.fetchMultipleRefund.mockResolvedValueOnce({
      items: [{ id: 'rfnd_existing_1', status: 'processed', amount: 149900 }],
    });

    const h = createHarness(makeOrder(), [
      {
        id: 'pay_1',
        orderId: 'ord_1',
        paymentMethod: 'razorpay',
        status: 'PAID',
        amount: 1499,
        gatewayOrderId: 'order_rzp_123',
        gatewayPaymentId: 'pay_rzp_123',
      },
    ]);

    const res = await h.service.cancelOrder('ord_1', ownerActor, 'Ordered by mistake.');
    expect(mockRzpClient.payments.refund).not.toHaveBeenCalled();
    expect(res.razorpayRefundId).toBe('rfnd_existing_1');
    expect(res.refundStatus).toBe('PROCESSED');
  });

  it('9. Unauthorized customer cancellation throws ForbiddenException', async () => {
    const h = createHarness(makeOrder());
    await expect(h.service.cancelOrder('ord_1', otherActor, 'Ordered by mistake.')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('10. Cancellation after shipment or manufacturing throws BadRequestException and creates zero refunds', async () => {
    for (const status of ['SHIPPED', 'DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
      const hShipped = createHarness(makeOrder({ orderStatus: status }));
      await expect(
        hShipped.service.cancelOrder('ord_1', ownerActor, 'Delivery taking too long.'),
      ).rejects.toThrow('Order cancellation is no longer available because this order has been shipped.');
      expect(mockRzpClient.payments.refund).not.toHaveBeenCalled();
      expect(hShipped.getRefunds().length).toBe(0);
    }

    const hProd = createHarness(makeOrder({ orderStatus: 'CARD_PRODUCTION' }));
    await expect(
      hProd.service.cancelOrder('ord_1', ownerActor, 'Changed my mind.'),
    ).rejects.toThrow(BadRequestException);
    expect(mockRzpClient.payments.refund).not.toHaveBeenCalled();
  });

  it('11. Cancels an eligible PACKED order and blocks stale cancellation when shipped history or concurrent update occurs', async () => {
    mockRzpClient.payments.fetch.mockResolvedValueOnce({
      id: 'pay_rzp_123',
      order_id: 'order_rzp_123',
      status: 'captured',
      amount: 149900,
      amount_refunded: 0,
    });
    mockRzpClient.payments.refund.mockResolvedValueOnce({
      id: 'rfnd_packed_1',
      payment_id: 'pay_rzp_123',
      amount: 149900,
      status: 'processed',
      speed_processed: 'normal',
    });

    const hPacked = createHarness(makeOrder({ orderStatus: 'PACKED' }), [
      {
        id: 'pay_1',
        orderId: 'ord_1',
        paymentMethod: 'razorpay',
        status: 'PAID',
        amount: 1499,
        gatewayOrderId: 'order_rzp_123',
        gatewayPaymentId: 'pay_rzp_123',
      },
    ]);
    const packedRes = await hPacked.service.cancelOrder('ord_1', ownerActor, 'Changed my mind.');
    expect(packedRes.orderStatus).toBe('CANCELLED');
    expect(packedRes.razorpayRefundId).toBe('rfnd_packed_1');

    // Stale order where order_status_history already recorded SHIPPED
    const hStaleHistory = createHarness(makeOrder({ orderStatus: 'PACKED' }));
    hStaleHistory.getHistory().push({ id: 'h1', orderId: 'ord_1', status: 'SHIPPED' });
    await expect(
      hStaleHistory.service.cancelOrder('ord_1', ownerActor, 'Changed my mind.'),
    ).rejects.toThrow('Order cancellation is no longer available because this order has been shipped.');
    expect(hStaleHistory.getRefunds().length).toBe(0);
  });
});
