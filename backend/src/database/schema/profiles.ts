import { pgTable, text, timestamp, jsonb, varchar, integer, boolean, index } from 'drizzle-orm/pg-core';
import { organizations, users } from './auth';

export interface CompiledTemplatePackage {
  sanitizedHtml: string;
  scopedCss: string;
  rawCss: string;
  detectedBindings: string[];
  warnings: string[];
  compiledAt: string;
}

/**
 * Visual Template Registry Table
 * Stores metadata, HTML/CSS source, compiled package, and lifecycle state for profile templates.
 */
export const templates = pgTable('templates', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 128 }).notNull(),
  slug: varchar('slug', { length: 128 }).notNull().unique(),
  description: text('description').notNull(),
  category: varchar('category', { length: 64 }).notNull(), // 'personal' | 'business' | 'corporate' | 'creative' | 'tech' | etc.
  thumbnailUrl: text('thumbnail_url').notNull(),
  supportedProfileTypes: jsonb('supported_profile_types').$type<string[]>().notNull().default(['personal', 'business']),
  requiredPlanId: varchar('required_plan_id', { length: 32 }).notNull().default('nano'),
  defaultThemeConfig: jsonb('default_theme_config').$type<Record<string, unknown>>().notNull().default({}),
  status: varchar('status', { length: 32 }).notNull().default('PUBLISHED'), // 'DRAFT' | 'PUBLISHED' | 'INACTIVE'
  templateSource: varchar('template_source', { length: 32 }).notNull().default('custom_html'), // 'builtin' | 'custom_html'
  templateType: varchar('template_type', { length: 32 }).notNull().default('PERSONAL'), // 'PERSONAL' | 'BUSINESS' | 'BOTH'
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  htmlContent: text('html_content'),
  cssContent: text('css_content'),
  compiledPackage: jsonb('compiled_package').$type<CompiledTemplatePackage | null>(),
  currentVersion: integer('current_version').notNull().default(1),
  publishedVersion: integer('published_version'),
  createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
  updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
  isFeatured: boolean('is_featured').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
});

/**
 * Profile Template Versions Table
 * Preserves immutable draft and published versions for safe editing and rollback.
 */
export const templateVersions = pgTable('template_versions', {
  id: varchar('id', { length: 64 }).primaryKey(),
  templateId: varchar('template_id', { length: 64 })
    .notNull()
    .references(() => templates.id, { onDelete: 'cascade' }),
  versionNumber: integer('version_number').notNull(),
  status: varchar('status', { length: 32 }).notNull().default('DRAFT'), // 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  htmlContent: text('html_content').notNull(),
  cssContent: text('css_content').notNull(),
  compiledPackage: jsonb('compiled_package').$type<CompiledTemplatePackage>().notNull(),
  changeNotes: text('change_notes'),
  createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

/**
 * Digital Profiles Table
 * Core digital identity entity supporting both Personal and Single Business modes.
 */
export const profiles = pgTable('profiles', {
  id: varchar('id', { length: 64 }).primaryKey(),
  slug: varchar('slug', { length: 128 }).notNull().unique(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  organizationId: text('organization_id').references(() => organizations.id, { onDelete: 'cascade' }),
  profileType: varchar('profile_type', { length: 32 }).notNull().default('personal'), // 'personal' | 'business'
  businessProfileType: varchar('business_profile_type', { length: 32 }).notNull().default('business_person'), // 'business_person' | 'company'
  displayName: varchar('display_name', { length: 128 }).notNull(),
  headline: varchar('headline', { length: 255 }),
  bio: text('bio'),
  avatarUrl: text('avatar_url'),
  coverUrl: text('cover_url'),
  phone: varchar('phone', { length: 32 }),
  whatsapp: varchar('whatsapp', { length: 32 }),
  email: varchar('email', { length: 255 }),
  website: varchar('website', { length: 255 }),
  address: text('address'),
  location: varchar('location', { length: 255 }),
  socialLinks: jsonb('social_links').$type<{ platform: string; url: string }[]>().notNull().default([]),
  skills: jsonb('skills').$type<string[]>().notNull().default([]),
  experience: jsonb('experience').$type<{ company: string; role: string; period?: string; description?: string }[]>().notNull().default([]),
  education: jsonb('education').$type<{ institution: string; degree: string; year?: string }[]>().notNull().default([]),
  achievements: jsonb('achievements').$type<{ title: string; year?: string; description?: string }[]>().notNull().default([]),
  portfolio: jsonb('portfolio').$type<{ title: string; imageUrl?: string; linkUrl?: string; description?: string }[]>().notNull().default([]),
  gallery: jsonb('gallery').$type<{ url: string; caption?: string }[]>().notNull().default([]),
  videos: jsonb('videos').$type<{ title: string; videoUrl: string; thumbnailUrl?: string }[]>().notNull().default([]),
  brochures: jsonb('brochures').$type<{ title: string; fileUrl: string; fileSize?: string }[]>().notNull().default([]),
  customFields: jsonb('custom_fields').$type<Record<string, unknown>>().notNull().default({}),
  templateId: varchar('template_id', { length: 64 }).notNull().default('cinematic-noir'),
  themeId: varchar('theme_id', { length: 64 }).notNull().default('cinematic-noir'), // Legacy alias
  themeConfig: jsonb('theme_config').$type<Record<string, unknown>>().notNull().default({}),
  status: varchar('status', { length: 32 }).notNull().default('DRAFT'), // 'DRAFT' | 'PENDING_PUBLICATION' | 'UNDER_REVIEW' | 'PLAN_PENDING' | 'APPROVED' | 'PUBLISHED' | 'REJECTED' | 'SUSPENDED' | 'UNPUBLISHED'
  isActive: boolean('is_active').notNull().default(false),
  publishedJson: jsonb('published_json').$type<Record<string, unknown>>().default({}),
  version: integer('version').notNull().default(1),
  publishedAt: timestamp('published_at'),
  /**
   * Username Locking — prevents slug/username changes after the profile URL has been
   * physically written to an NFC chip. Once locked, the username is permanent unless
   * an admin explicitly unlocks it.
   */
  usernameLocked: boolean('username_locked').notNull().default(false),
  usernameLockedAt: timestamp('username_locked_at'),
  companyId: varchar('company_id', { length: 64 }),
  assignedTeamMemberId: varchar('assigned_team_member_id', { length: 64 }),
  designation: varchar('designation', { length: 80 }),
  department: varchar('department', { length: 60 }),
  employeeCode: varchar('employee_code', { length: 64 }),
  directPhone: varchar('direct_phone', { length: 32 }),
  workEmail: varchar('work_email', { length: 254 }),
  phoneExtension: varchar('phone_extension', { length: 6 }),
  personalSocials: jsonb('personal_socials').$type<{ platform: string; url: string }[]>().notNull().default([]),
  locationOverride: varchar('location_override', { length: 255 }),
  visibility: jsonb('visibility').$type<{
    showAbout: boolean;
    showBranches: boolean;
    showVentures: boolean;
    showCatalogue: boolean;
    showCompanySocials: boolean;
    showBusinessHours: boolean;
    showGst: boolean;
    showDepartments?: boolean;
    showPeople?: boolean;
  }>().notNull().default({
    showAbout: true,
    showBranches: true,
    showVentures: true,
    showCatalogue: true,
    showCompanySocials: true,
    showBusinessHours: true,
    showGst: true,
    showDepartments: true,
    showPeople: true,
  }),
  deletedAt: timestamp('deleted_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  companyIdIdx: index('idx_profiles_company_id').on(table.companyId),
  assignedTeamMemberIdIdx: index('idx_profiles_assigned_team_member_id').on(table.assignedTeamMemberId),
}));

/**
 * Associated Businesses Table (Multiple Business Support for Personal Profiles)
 * Allows a personal profile to showcase multiple ventures (e.g. John Mathew's 3 companies).
 */
export const profileBusinesses = pgTable('profile_businesses', {
  id: varchar('id', { length: 64 }).primaryKey(),
  profileId: varchar('profile_id', { length: 64 })
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  tagline: varchar('tagline', { length: 255 }),
  logoUrl: text('logo_url'),
  coverUrl: text('cover_url'),
  description: text('description'),
  website: varchar('website', { length: 255 }),
  email: varchar('email', { length: 255 }),
  phone: varchar('phone', { length: 32 }),
  whatsapp: varchar('whatsapp', { length: 32 }),
  address: text('address'),
  googleMapsUrl: text('google_maps_url'),
  googleReviewUrl: text('google_review_url'),
  brochureUrl: text('brochure_url'),
  socialLinks: jsonb('social_links').$type<{ platform: string; url: string }[]>().notNull().default([]),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

/**
 * Profile Catalogue Items (Products & Services)
 * Supported for Single Business Profiles or associated child businesses.
 */
export const profileCatalogueItems = pgTable('profile_catalogue_items', {
  id: varchar('id', { length: 64 }).primaryKey(),
  profileId: varchar('profile_id', { length: 64 })
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  businessId: varchar('business_id', { length: 64 })
    .references(() => profileBusinesses.id, { onDelete: 'cascade' }),
  type: varchar('type', { length: 32 }).notNull(), // 'product' | 'service'
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  price: varchar('price', { length: 64 }),
  currency: varchar('currency', { length: 8 }).notNull().default('INR'),
  imageUrl: text('image_url'),
  actionUrl: text('action_url'),
  actionLabel: varchar('action_label', { length: 64 }).notNull().default('Enquire'),
  displayOrder: integer('display_order').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

/**
 * Profile Sections Table
 * Dynamic configuration for section ordering, custom titles, and visibility toggling.
 */
export const profileSections = pgTable('profile_sections', {
  id: varchar('id', { length: 64 }).primaryKey(),
  profileId: varchar('profile_id', { length: 64 })
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  sectionType: varchar('section_type', { length: 64 }).notNull(), // 'identity' | 'contacts' | 'socials' | 'bio' | 'businesses' | 'products' | 'services' | 'gallery' | 'videos' | 'brochure' | 'google_review' | 'google_maps' | 'save_contact' | 'exchange_contact'
  title: varchar('title', { length: 128 }),
  isEnabled: boolean('is_enabled').notNull().default(true),
  displayOrder: integer('display_order').notNull().default(0),
  configJson: jsonb('config_json').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});


/**
 * Username Aliases Table
 * When a profile's username (slug) changes before an NFC card is locked to it,
 * the old username is preserved as an alias so any existing bookmarks or QR codes still resolve.
 * Once a card is NFC-locked, username changes are blocked entirely.
 */
export const usernameAliases = pgTable('username_aliases', {
  id: varchar('id', { length: 64 }).primaryKey(),
  profileId: varchar('profile_id', { length: 64 })
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  alias: varchar('alias', { length: 128 }).notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});
