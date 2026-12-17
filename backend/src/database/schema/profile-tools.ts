import { boolean, date, integer, pgTable, primaryKey, text, timestamp, varchar } from 'drizzle-orm/pg-core';
import { profiles } from './profiles';
import { users } from './auth';

export const resellerLimits = pgTable('reseller_limits', {
  userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  quota: integer('quota').notNull(),
  used: integer('used').notNull().default(0),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  enabled: boolean('enabled').notNull().default(true),
  updatedBy: text('updated_by').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
export const profileActionCounts = pgTable('profile_action_counts', {
  profileId: varchar('profile_id', { length: 64 }).notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  day: date('day').notNull().defaultNow(),
  action: text('action').notNull(),
  source: text('source').notNull(),
  total: integer('total').notNull().default(1),
}, t => [primaryKey({ columns: [t.profileId, t.day, t.source, t.action] })]);
