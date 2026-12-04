import { pgTable, text, timestamp, varchar, integer, real, jsonb, uniqueIndex } from 'drizzle-orm/pg-core';
import { users } from './auth';
import { profiles } from './profiles';

export interface ShippingAddressData {
  recipientName: string;
  phone: string;
  email?: string;
  whatsappNumber?: string;
  street: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  deliveryInstructions?: string;
}

/**
 * Physical NFC Card Orders Table
 * Tracks physical card manufacturing, profile association, multi-gateway payments, and logistics tracking.
 */
export const orders = pgTable('orders', {
  id: varchar('id', { length: 64 }).primaryKey(),
  orderNumber: varchar('order_number', { length: 32 }).notNull().unique(),
  orderType: varchar('order_type', { length: 32 }).notNull().default('standard'), // 'standard' | 'admin_issued'
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  profileId: varchar('profile_id', { length: 64 })
    .references(() => profiles.id, { onDelete: 'set null' }),
  material: varchar('material', { length: 32 }).notNull().default('pvc'), // 'pvc' | 'metal' | 'wood'
  quantity: integer('quantity').notNull().default(1),
  shippingAddress: jsonb('shipping_address').$type<ShippingAddressData>().notNull(),
  orderStatus: varchar('order_status', { length: 32 }).notNull().default('ORDER_PLACED'), // 'ORDER_PLACED' | 'PAYMENT_PENDING' | 'ORDER_CONFIRMED' | 'DESIGN_REVIEW' | 'CARD_PRODUCTION' | 'CARD_READY' | 'DISPATCHED' | 'IN_TRANSIT' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED' | 'ON_HOLD'
  paymentStatus: varchar('payment_status', { length: 32 }).notNull().default('PENDING'), // 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'COD_PENDING' | 'COD_COLLECTED'
  paymentMethod: varchar('payment_method', { length: 32 }).notNull().default('razorpay'), // 'razorpay' | 'upi' | 'cod' | 'offline'
  paymentReference: varchar('payment_reference', { length: 128 }),
  profileAssistanceStatus: varchar('profile_assistance_status', { length: 32 }).notNull().default('NOT_REQUIRED'), // 'NOT_REQUIRED' | 'REQUESTED' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED'
  profileAssistanceNotes: text('profile_assistance_notes'),
  subtotal: real('subtotal').notNull().default(0),
  discountAmount: real('discount_amount').notNull().default(0),
  couponId: varchar('coupon_id', { length: 64 }),
  couponCode: varchar('coupon_code', { length: 64 }),
  originalTotalAmount: real('original_total_amount'),
  shippingCost: real('shipping_cost').notNull().default(0),
  taxAmount: real('tax_amount').notNull().default(0),
  taxRate: real('tax_rate'),
  taxMethod: varchar('tax_method', { length: 16 }),
  taxLabel: varchar('tax_label', { length: 32 }),
  totalAmount: real('total_amount').notNull().default(0),
  currency: varchar('currency', { length: 8 }).notNull().default('INR'),
  trackingNumber: varchar('tracking_number', { length: 128 }),
  courierName: varchar('courier_name', { length: 64 }),
  trackingUrl: text('tracking_url'),
  notes: text('notes'),
  internalNotes: text('internal_notes'),
  cancellationReason: text('cancellation_reason'),
  cancellationNote: text('cancellation_note'),
  cancelledAt: timestamp('cancelled_at'),
  cancelledBy: text('cancelled_by'),
  refundStatus: varchar('refund_status', { length: 32 }), // 'NOT_REQUIRED' | 'PENDING' | 'PROCESSING' | 'PROCESSED' | 'FAILED'
  refundAmount: real('refund_amount'),
  razorpayRefundId: varchar('razorpay_refund_id', { length: 128 }),
  refundInitiatedAt: timestamp('refund_initiated_at'),
  refundProcessedAt: timestamp('refund_processed_at'),
  refundFailureReason: text('refund_failure_reason'),
  refundMethod: varchar('refund_method', { length: 64 }),
  idempotencyKey: varchar('idempotency_key', { length: 128 }),
  invoiceNumber: varchar('invoice_number', { length: 64 }),
  invoiceIssuedAt: timestamp('invoice_issued_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  userIdempotencyIdx: uniqueIndex('idx_orders_user_idempotency').on(table.userId, table.idempotencyKey),
}));

/**
 * Real-time Order Status History Timeline Table
 * Stores permanent historical log of order progress events with timestamps and executor attribution.
 */
export const orderStatusHistory = pgTable('order_status_history', {
  id: varchar('id', { length: 64 }).primaryKey(),
  orderId: varchar('order_id', { length: 64 })
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  status: varchar('status', { length: 32 }).notNull(),
  title: varchar('title', { length: 128 }).notNull(),
  description: text('description'),
  updatedBy: text('updated_by').default('system'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

/**
 * Payments & Financial Audit Table
 * Captures discrete payment transaction records for Razorpay, simulated UPI, and Cash on Delivery.
 */
export const payments = pgTable('payments', {
  id: varchar('id', { length: 64 }).primaryKey(),
  orderId: varchar('order_id', { length: 64 })
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  paymentMethod: varchar('payment_method', { length: 32 }).notNull(), // 'razorpay' | 'upi' | 'cod' | 'offline'
  amount: real('amount').notNull(),
  currency: varchar('currency', { length: 8 }).notNull().default('INR'),
  status: varchar('status', { length: 32 }).notNull().default('PENDING'), // 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'COD_PENDING' | 'COD_COLLECTED'
  gatewayOrderId: varchar('gateway_order_id', { length: 128 }),
  gatewayPaymentId: varchar('gateway_payment_id', { length: 128 }),
  gatewaySignature: text('gateway_signature'),
  errorMessage: text('error_message'),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

/**
 * Order Refunds Audit Table
 * Stores idempotent Razorpay refund attempts, statuses, gateway responses, and timestamps.
 */
export const orderRefunds = pgTable('order_refunds', {
  id: varchar('id', { length: 64 }).primaryKey(),
  orderId: varchar('order_id', { length: 64 })
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  paymentId: varchar('payment_id', { length: 64 })
    .references(() => payments.id, { onDelete: 'set null' }),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  gateway: varchar('gateway', { length: 32 }).notNull().default('razorpay'),
  gatewayPaymentId: varchar('gateway_payment_id', { length: 128 }),
  gatewayRefundId: varchar('gateway_refund_id', { length: 128 }),
  idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull().unique(),
  amount: real('amount').notNull(),
  currency: varchar('currency', { length: 8 }).notNull().default('INR'),
  status: varchar('status', { length: 32 }).notNull().default('PENDING'), // 'PENDING' | 'PROCESSING' | 'PROCESSED' | 'FAILED'
  speedProcessed: varchar('speed_processed', { length: 32 }),
  failureReason: text('failure_reason'),
  gatewayResponse: jsonb('gateway_response'),
  initiatedAt: timestamp('initiated_at').notNull().defaultNow(),
  processedAt: timestamp('processed_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});
