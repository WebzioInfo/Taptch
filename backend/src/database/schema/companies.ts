import {
  pgTable,
  text,
  timestamp,
  jsonb,
  varchar,
  integer,
  numeric,
  boolean,
  index,
} from 'drizzle-orm/pg-core';
import { users } from './auth';

export interface CompanyBusinessHour {
  day: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
  closed: boolean;
  open?: string;
  close?: string;
}

export interface CompanySocialLink {
  platform: string;
  url: string;
}

export interface ProfileVisibilityConfig {
  showAbout: boolean;
  showBranches: boolean;
  showVentures: boolean;
  showCatalogue: boolean;
  showCompanySocials: boolean;
  showBusinessHours: boolean;
  showGst: boolean;
  showDepartments?: boolean;
  showPeople?: boolean;
  showDirectCoordinates?: boolean;
  hiddenContactIds?: string[];
  hiddenPersonIds?: string[];
  hiddenBranchIds?: string[];
  hiddenVentureIds?: string[];
}

export const DEFAULT_PROFILE_VISIBILITY: ProfileVisibilityConfig = {
  showAbout: true,
  showBranches: true,
  showVentures: true,
  showCatalogue: true,
  showCompanySocials: true,
  showBusinessHours: true,
  showGst: true,
  showDepartments: true,
  showPeople: true,
};

export const companies = pgTable('companies', {
  id: varchar('id', { length: 64 }).primaryKey(),
  businessAccountId: text('business_account_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 128 }).notNull(),
  tagline: varchar('tagline', { length: 100 }),
  industry: varchar('industry', { length: 100 }),
  logoUrl: text('logo_url'),
  coverUrl: text('cover_url'),
  brandColor: varchar('brand_color', { length: 7 }),
  about: text('about'),
  foundedYear: integer('founded_year'),
  mainPhone: varchar('main_phone', { length: 32 }),
  secondaryPhone: varchar('secondary_phone', { length: 32 }),
  whatsapp: varchar('whatsapp', { length: 32 }),
  generalEmail: varchar('general_email', { length: 254 }),
  additionalEmails: jsonb('additional_emails').$type<string[]>().notNull().default([]),
  website: varchar('website', { length: 2048 }),
  addressLine1: varchar('address_line1', { length: 255 }),
  addressLine2: varchar('address_line2', { length: 255 }),
  city: varchar('city', { length: 100 }),
  state: varchar('state', { length: 100 }),
  pincode: varchar('pincode', { length: 16 }),
  country: varchar('country', { length: 100 }).notNull().default('India'),
  businessHours: jsonb('business_hours').$type<CompanyBusinessHour[]>().notNull().default([]),
  gstNumber: varchar('gst_number', { length: 15 }),
  socialLinks: jsonb('social_links').$type<CompanySocialLink[]>().notNull().default([]),
  deletedAt: timestamp('deleted_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const companyBranches = pgTable(
  'company_branches',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    companyId: varchar('company_id', { length: 64 })
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 80 }).notNull(),
    address: varchar('address', { length: 200 }),
    city: varchar('city', { length: 100 }),
    phone: varchar('phone', { length: 32 }),
    mapsUrl: varchar('maps_url', { length: 2048 }),
    sortOrder: integer('sort_order').notNull().default(0),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    companyIdIdx: index('idx_company_branches_company_id').on(table.companyId),
  }),
);

export const companyVentures = pgTable(
  'company_ventures',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    companyId: varchar('company_id', { length: 64 })
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 80 }).notNull(),
    role: varchar('role', { length: 100 }),
    logoUrl: text('logo_url'),
    description: text('description'),
    websiteUrl: varchar('website_url', { length: 2048 }),
    sortOrder: integer('sort_order').notNull().default(0),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    companyIdIdx: index('idx_company_ventures_company_id').on(table.companyId),
  }),
);

export const companyCatalogueItems = pgTable(
  'company_catalogue_items',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    companyId: varchar('company_id', { length: 64 })
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 32 }).notNull().default('product'), // 'product' | 'service'
    title: varchar('title', { length: 80 }).notNull(),
    description: varchar('description', { length: 300 }),
    price: numeric('price', { precision: 12, scale: 2 }),
    currency: varchar('currency', { length: 8 }).notNull().default('INR'),
    imageUrl: text('image_url'),
    actionUrl: varchar('action_url', { length: 2048 }),
    actionLabel: varchar('action_label', { length: 64 }).notNull().default('Enquire'),
    sortOrder: integer('sort_order').notNull().default(0),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    companyIdIdx: index('idx_company_catalogue_items_company_id').on(table.companyId),
  }),
);

export const companyContacts = pgTable(
  'company_contacts',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    companyId: varchar('company_id', { length: 64 })
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 24 }).notNull().default('department'), // 'department' | 'general'
    label: varchar('label', { length: 60 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    email: varchar('email', { length: 254 }),
    isWhatsapp: boolean('is_whatsapp').notNull().default(false),
    isPublic: boolean('is_public').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    companyIdIdx: index('idx_company_contacts_company_id').on(table.companyId),
    sortOrderIdx: index('idx_company_contacts_sort_order').on(table.companyId, table.sortOrder),
  }),
);

export const companyPeople = pgTable(
  'company_people',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    companyId: varchar('company_id', { length: 64 })
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    position: varchar('position', { length: 80 }).notNull(),
    name: varchar('name', { length: 128 }).notNull(),
    phone: varchar('phone', { length: 32 }),
    email: varchar('email', { length: 254 }),
    photoUrl: text('photo_url'),
    isPublic: boolean('is_public').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => ({
    companyIdIdx: index('idx_company_people_company_id').on(table.companyId),
    sortOrderIdx: index('idx_company_people_sort_order').on(table.companyId, table.sortOrder),
  }),
);
