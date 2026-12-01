import { pgTable, varchar, boolean, real, text, timestamp } from 'drizzle-orm/pg-core';
import { users } from './auth';

/**
 * Global Tax & GST Configuration Table (singleton row id='default')
 * Initial defaults disable GST (gstEnabled=false, gstRate=0).
 */
export const taxSettings = pgTable('tax_settings', {
  id: varchar('id', { length: 64 }).primaryKey().default('default'),
  gstEnabled: boolean('gst_enabled').notNull().default(false),
  gstRate: real('gst_rate').notNull().default(0),
  taxMethod: varchar('tax_method', { length: 16 }).notNull().default('exclusive'), // 'exclusive' | 'inclusive'
  taxLabel: varchar('tax_label', { length: 32 }).notNull().default('GST'),
  gstin: varchar('gstin', { length: 32 }),
  updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
