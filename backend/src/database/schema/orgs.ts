import { boolean, integer, pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core';
import { organizations, users } from './auth';
import { profiles } from './profiles';

export const departments = pgTable('departments', {
  id: varchar('id', { length: 64 }).primaryKey(),
  organizationId: text('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 128 }).notNull(),
  managerId: text('manager_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const teamMembers = pgTable('team_members', {
  id: varchar('id', { length: 64 }).primaryKey(),
  businessAccountId: text('business_account_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  organizationId: text('organization_id').references(() => organizations.id, {
    onDelete: 'set null',
  }),
  departmentId: varchar('department_id', { length: 64 }).references(() => departments.id, {
    onDelete: 'set null',
  }),
  fullName: varchar('full_name', { length: 128 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 32 }),
  designation: varchar('designation', { length: 128 }).notNull(),
  employeeId: varchar('employee_id', { length: 64 }),
  profileId: varchar('profile_id', { length: 64 }).references(() => profiles.id, {
    onDelete: 'set null',
  }),
  nfcCardId: varchar('nfc_card_id', { length: 64 }),
  status: varchar('status', { length: 32 }).notNull().default('ACTIVE'),
  showOnCompanyProfile: boolean('show_on_company_profile').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const teamCardAssignmentHistory = pgTable('team_card_assignment_history', {
  id: varchar('id', { length: 64 }).primaryKey(),
  businessAccountId: text('business_account_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  nfcCardId: varchar('nfc_card_id', { length: 64 }).notNull(),
  previousMemberId: varchar('previous_member_id', { length: 64 }),
  newMemberId: varchar('new_member_id', { length: 64 }),
  previousProfileId: varchar('previous_profile_id', { length: 64 }),
  newProfileId: varchar('new_profile_id', { length: 64 }),
  assignedBy: text('assigned_by')
    .notNull()
    .references(() => users.id),
  reason: varchar('reason', { length: 255 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

