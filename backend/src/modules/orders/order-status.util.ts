/**
 * Canonical Order Status & Notification Copy Registry
 *
 * Single backend source of truth for translating internal DB order statuses
 * into consistent, human-readable customer & admin labels and notification copy.
 */

export const CANONICAL_ORDER_STAGES = [
  'ORDER_CONFIRMED',
  'CARD_PRODUCTION',
  'CARD_READY',
  'DISPATCHED',
  'DELIVERED',
] as const;

export type CanonicalOrderStage = (typeof CANONICAL_ORDER_STAGES)[number];

const ORDER_STATUS_DISPLAY_LABELS: Record<string, string> = {
  ORDER_PLACED: 'Order Placed',
  PAYMENT_PENDING: 'Payment Pending',
  PENDING: 'Pending',
  ON_HOLD: 'On Hold',
  ORDER_CONFIRMED: 'Confirmed',
  CONFIRMED: 'Confirmed',
  DESIGN_REVIEW: 'Processing',
  CARD_PRODUCTION: 'Processing',
  PROCESSING: 'Processing',
  PACKED: 'Processing',
  CARD_READY: 'Ready for Dispatch',
  READY_FOR_DISPATCH: 'Ready for Dispatch',
  DISPATCHED: 'Shipped',
  SHIPPED: 'Shipped',
  IN_TRANSIT: 'Shipped',
  OUT_FOR_DELIVERY: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  CANCELED: 'Cancelled',
};

export function normalizeOrderStatusKey(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
}

export function getOrderStatusLabel(raw?: string | null): string {
  const key = normalizeOrderStatusKey(raw);
  if (!key) return 'Unknown';
  if (ORDER_STATUS_DISPLAY_LABELS[key]) {
    return ORDER_STATUS_DISPLAY_LABELS[key];
  }
  return key
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getOrderStatusNotificationCopy(
  statusRaw: string,
  orderLabel: string,
): { title: string; message: string } {
  const key = normalizeOrderStatusKey(statusRaw);
  switch (key) {
    case 'ORDER_CONFIRMED':
    case 'CONFIRMED':
      return {
        title: 'Order Confirmed',
        message: `Your order ${orderLabel} has been confirmed.`,
      };
    case 'CARD_PRODUCTION':
    case 'PROCESSING':
    case 'DESIGN_REVIEW':
      return {
        title: 'Order Processing',
        message: `Your order ${orderLabel} is now being processed.`,
      };
    case 'CARD_READY':
    case 'READY_FOR_DISPATCH':
      return {
        title: 'Ready for Dispatch',
        message: `Your order ${orderLabel} is ready for dispatch.`,
      };
    case 'DISPATCHED':
    case 'SHIPPED':
    case 'IN_TRANSIT':
    case 'OUT_FOR_DELIVERY':
      return {
        title: 'Order Shipped',
        message: `Your order ${orderLabel} has been shipped.`,
      };
    case 'DELIVERED':
      return {
        title: 'Order Delivered',
        message: `Your order ${orderLabel} has been delivered.`,
      };
    case 'CANCELLED':
    case 'CANCELED':
      return {
        title: 'Order Cancelled',
        message: `Your order ${orderLabel} has been cancelled.`,
      };
    default: {
      const label = getOrderStatusLabel(key);
      return {
        title: `Order ${label}`,
        message: `Your order ${orderLabel} is now ${label.toLowerCase()}.`,
      };
    }
  }
}
