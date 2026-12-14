import { describe, it, expect } from 'vitest';
import {
  CANONICAL_ORDER_STAGES,
  getOrderStatusLabel,
  getOrderStatusNotificationCopy,
} from '../modules/orders/order-status.util';

describe('Canonical Order Status & Notification Copy', () => {
  it('maps the 5 canonical fulfillment stages to consistent user-facing labels', () => {
    expect(CANONICAL_ORDER_STAGES).toEqual([
      'ORDER_CONFIRMED',
      'CARD_PRODUCTION',
      'CARD_READY',
      'DISPATCHED',
      'DELIVERED',
    ]);
    expect(getOrderStatusLabel('ORDER_CONFIRMED')).toBe('Confirmed');
    expect(getOrderStatusLabel('CARD_PRODUCTION')).toBe('Processing');
    expect(getOrderStatusLabel('CARD_READY')).toBe('Ready for Dispatch');
    expect(getOrderStatusLabel('DISPATCHED')).toBe('Shipped');
    expect(getOrderStatusLabel('DELIVERED')).toBe('Delivered');
  });

  it('produces clean notification titles and messages without raw enum tokens', () => {
    const orderNum = 'TAP-2026-5059';
    for (const status of CANONICAL_ORDER_STAGES) {
      const copy = getOrderStatusNotificationCopy(status, orderNum);
      expect(copy.title).not.toMatch(/CARD_PRODUCTION|CARD_READY|ORDER_CONFIRMED/);
      expect(copy.message).not.toMatch(/CARD_PRODUCTION|CARD_READY|ORDER_CONFIRMED/);
      expect(copy.message).toContain(orderNum);
    }

    expect(getOrderStatusNotificationCopy('CARD_READY', orderNum)).toEqual({
      title: 'Ready for Dispatch',
      message: 'Your order TAP-2026-5059 is ready for dispatch.',
    });
    expect(getOrderStatusNotificationCopy('CARD_PRODUCTION', 'TAP-2026-4172')).toEqual({
      title: 'Order Processing',
      message: 'Your order TAP-2026-4172 is now being processed.',
    });
  });
});
