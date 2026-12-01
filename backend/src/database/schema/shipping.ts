import { pgTable, varchar, boolean, real, text, timestamp } from 'drizzle-orm/pg-core';
import { users } from './auth';

/**
 * Global Shipping & Delivery Configuration Table (singleton row id='default')
 * Initial defaults guarantee FREE delivery (₹0) for every order.
 */
export const shippingSettings = pgTable('shipping_settings', {
  id: varchar('id', { length: 64 }).primaryKey().default('default'),
  shippingEnabled: boolean('shipping_enabled').notNull().default(true),
  defaultShippingCharge: real('default_shipping_charge').notNull().default(0),
  freeShippingEnabled: boolean('free_shipping_enabled').notNull().default(true),
  freeShippingThreshold: real('free_shipping_threshold').notNull().default(0),
  minOrderAmount: real('min_order_amount'),
  maxOrderAmount: real('max_order_amount'),
  minShippingCharge: real('min_shipping_charge').notNull().default(0),
  maxShippingCharge: real('max_shipping_charge').notNull().default(0),
  updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
