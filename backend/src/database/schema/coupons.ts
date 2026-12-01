import {
  pgTable,
  varchar,
  text,
  real,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { users } from './auth';
import { orders } from './orders';

/**
 * Discount & Promotional Coupons Table
 * Stores admin-managed percentage (and extensible fixed-amount) coupons with single-use / multi-use controls.
 */
export const coupons = pgTable(
  'coupons',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    code: varchar('code', { length: 64 }).notNull().unique(),
    description: text('description'),
    discountType: varchar('discount_type', { length: 32 }).notNull().default('PERCENTAGE'), // 'PERCENTAGE' | 'FIXED_AMOUNT'
    discountValue: real('discount_value').notNull(),
    maxDiscountAmount: real('max_discount_amount'),
    minOrderAmount: real('min_order_amount'),
    usageType: varchar('usage_type', { length: 32 }).notNull().default('MULTIPLE_USE'), // 'SINGLE_USE' | 'MULTIPLE_USE'
    usageLimit: integer('usage_limit'),
    usedCount: integer('used_count').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    codeIdx: uniqueIndex('idx_coupons_code').on(table.code),
    activeExpiryIdx: index('idx_coupons_active_expires').on(table.isActive, table.expiresAt),
  }),
);

/**
 * Coupon Redemptions Audit Table
 * Records every confirmed coupon redemption tied to a paid/confirmed order.
 * Unique on order_id to guarantee idempotent single redemption per order even under concurrent webhooks.
 */
export const couponRedemptions = pgTable(
  'coupon_redemptions',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    couponId: varchar('coupon_id', { length: 64 })
      .notNull()
      .references(() => coupons.id, { onDelete: 'cascade' }),
    orderId: varchar('order_id', { length: 64 })
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    couponCode: varchar('coupon_code', { length: 64 }).notNull(),
    originalAmount: real('original_amount').notNull(),
    discountAmount: real('discount_amount').notNull(),
    finalAmount: real('final_amount').notNull(),
    redeemedAt: timestamp('redeemed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    orderUniqueIdx: uniqueIndex('idx_coupon_redemptions_order_unique').on(table.orderId),
    couponRedeemedIdx: index('idx_coupon_redemptions_coupon_redeemed').on(
      table.couponId,
      table.redeemedAt,
    ),
  }),
);
