import { pgTable, text, timestamp, boolean, jsonb, varchar, integer, real } from 'drizzle-orm/pg-core';
import { organizations, users } from './auth';

export interface PlanLimits {
  profiles: number; // -1 = Unlimited
  nfcCards: number;
  teamMembers: number;
  businesses: number;
  galleryItems: number;
  catalogueItems: number;
  videos: number;
  customTemplates: number;
}

export interface PlanFeatures {
  // Profile
  profileCreation: boolean;
  multipleProfiles: boolean;
  advancedTemplates: boolean;
  customBranding: boolean;
  customProfileUrl: boolean;
  profileSeo: boolean;
  // Business
  companyProfile: boolean;
  teamManagement: boolean;
  multipleTeamMembers: boolean;
  teamLeadCapture: boolean;
  companyBranding: boolean;
  bulkProvisioning: boolean;
  // Content
  productCatalogue: boolean;
  imageGallery: boolean;
  videoSupport: boolean;
  brochureDownload: boolean;
  servicesSection: boolean;
  socialLinks: boolean;
  // Marketing & Analytics
  leadCapture: boolean;
  contactDownloads: boolean;
  analytics: boolean;
  advancedAnalytics: boolean;
  googleReviewLinks: boolean;
  customQr: boolean;
  // Support
  standardSupport: boolean;
  prioritySupport: boolean;
  dedicatedSupport: boolean;
}

export interface PlanSettings {
  renewalEnabled: boolean;
}

export const plans = pgTable('plans', {
  id: varchar('id', { length: 64 }).primaryKey(), // 'free', 'pro', 'business', 'enterprise', 'nano', 'micro', 'mini', 'max', or UUID/slug
  code: varchar('code', { length: 64 }).unique(),
  name: varchar('name', { length: 128 }).notNull(),
  description: text('description').notNull(),
  detailedDescription: text('detailed_description'),
  accountType: varchar('account_type', { length: 16 }).notNull().default('BOTH'), // 'PERSONAL' | 'BUSINESS' | 'BOTH'
  price: real('price').notNull().default(0),
  currency: varchar('currency', { length: 8 }).notNull().default('INR'),
  billingType: varchar('billing_type', { length: 16 }).notNull().default('FREE'), // 'FREE' | 'MONTHLY' | 'YEARLY' | 'LIFETIME'
  billingDuration: integer('billing_duration'), // months (null for FREE / LIFETIME)
  trialDays: integer('trial_days').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  isPublic: boolean('is_public').notNull().default(true),
  isFeatured: boolean('is_featured').notNull().default(false),
  displayOrder: integer('display_order').notNull().default(0),
  limits: jsonb('limits').$type<PlanLimits>(),
  features: jsonb('features').$type<PlanFeatures>(),
  settings: jsonb('settings').$type<PlanSettings>(),
  adminNotes: text('admin_notes'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const planEntitlements = pgTable('plan_entitlements', {
  id: varchar('id', { length: 64 }).primaryKey(),
  planId: varchar('plan_id', { length: 64 })
    .notNull()
    .references(() => plans.id, { onDelete: 'cascade' }),
  entitlementKey: varchar('entitlement_key', { length: 64 }).notNull(), // 'max_profiles', 'max_cards', etc.
  value: jsonb('value').$type<number | boolean | string>().notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const tenantSubscriptions = pgTable('tenant_subscriptions', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }),
  organizationId: text('organization_id').references(() => organizations.id, { onDelete: 'cascade' }),
  planId: varchar('plan_id', { length: 64 })
    .notNull()
    .references(() => plans.id),
  assignedBy: text('assigned_by')
    .notNull()
    .references(() => users.id),
  status: varchar('status', { length: 32 }).notNull().default('active'), // 'active' | 'inactive' | 'suspended' | 'expired' | 'cancelled'
  paymentStatus: varchar('payment_status', { length: 32 }).notNull().default('NOT_RECORDED'), // 'NOT_RECORDED' | 'PENDING_VERIFICATION' | 'PAID' | 'PARTIALLY_PAID' | 'WAIVED' | 'REFUNDED'
  amountInr: text('amount_inr'),
  startDate: timestamp('start_date').notNull().defaultNow(),
  validUntil: timestamp('valid_until'),
  renewalEnabled: boolean('renewal_enabled').notNull().default(false),
  assignmentType: varchar('assignment_type', { length: 16 }).notNull().default('MANUAL'), // 'FREE' | 'MANUAL' | 'PAID'
  assignmentReason: text('assignment_reason'),
  planSnapshot: jsonb('plan_snapshot').$type<Record<string, any>>(),
  notes: text('notes'),
  cancelledAt: timestamp('cancelled_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});
