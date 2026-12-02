export const FULFILLMENT_STAGES = [
  'ORDER_CONFIRMED',
  'CARD_PRODUCTION',
  'CARD_READY',
  'DISPATCHED',
  'DELIVERED',
] as const;

export type FulfillmentStage = (typeof FULFILLMENT_STAGES)[number];

const STATUS_LABELS: Record<string, string> = {
  // Order / Fulfillment statuses
  ORDER_PLACED: 'Order Placed',
  PENDING: 'Pending',
  ORDER_CONFIRMED: 'Confirmed',
  CONFIRMED: 'Confirmed',
  DESIGN_REVIEW: 'Design Review',
  CARD_PRODUCTION: 'Processing',
  PROCESSING: 'Processing',
  CARD_READY: 'Ready for Dispatch',
  READY_FOR_DISPATCH: 'Ready for Dispatch',
  DISPATCHED: 'Shipped',
  SHIPPED: 'Shipped',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  // Payment statuses
  PAYMENT_PENDING: 'Payment pending',
  PAID: 'Paid',
  FAILED: 'Failed',
  REFUNDED: 'Refunded',
  NOT_APPLICABLE: 'Not applicable',
  COD_PENDING: 'COD pending',
  ADMIN_ISSUED: 'Admin issued',
};

export function formatOrderStatusLabel(raw?: string | null): string {
  if (!raw) return '—';
  const key = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (STATUS_LABELS[key]) return STATUS_LABELS[key];
  return raw
    .trim()
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getStatusPillClass(raw?: string | null): string {
  const key = (raw || '').trim().toUpperCase();
  if (key === 'PAID' || key === 'DELIVERED' || key === 'ORDER_CONFIRMED' || key === 'CONFIRMED') {
    return 'bg-[#dcfce7] text-[#166534]';
  }
  if (key === 'CANCELLED' || key === 'FAILED') {
    return 'bg-[#fee2e2] text-[#991b1b]';
  }
  if (
    key === 'DISPATCHED' ||
    key === 'SHIPPED' ||
    key === 'CARD_READY' ||
    key === 'READY_FOR_DISPATCH' ||
    key === 'CARD_PRODUCTION' ||
    key === 'PROCESSING'
  ) {
    return 'bg-[#e0f2fe] text-[#075985]';
  }
  if (key === 'PAYMENT_PENDING' || key === 'PENDING' || key === 'COD_PENDING') {
    return 'bg-[#fef3c7] text-[#92400e]';
  }
  return 'bg-[#f3f4f5] text-[#5f5e61]';
}

export function formatCurrencyInr(amount?: number | string | null): string {
  const num = typeof amount === 'string' ? Number.parseFloat(amount) : (amount ?? 0);
  if (!Number.isFinite(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatOrderDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
