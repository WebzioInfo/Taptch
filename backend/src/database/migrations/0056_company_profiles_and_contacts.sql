-- Migration 0056: Company Profiles, Department Contacts & Key People

ALTER TABLE "profiles"
  ADD COLUMN IF NOT EXISTS "business_profile_type" varchar(32) NOT NULL DEFAULT 'business_person';

UPDATE "profiles"
SET "business_profile_type" = 'business_person'
WHERE "business_profile_type" IS NULL;

CREATE INDEX IF NOT EXISTS "idx_profiles_business_profile_type"
  ON "profiles" ("business_profile_type");

ALTER TABLE "companies"
  ADD COLUMN IF NOT EXISTS "secondary_phone" varchar(32),
  ADD COLUMN IF NOT EXISTS "whatsapp" varchar(32),
  ADD COLUMN IF NOT EXISTS "additional_emails" jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS "company_contacts" (
  "id" varchar(64) PRIMARY KEY,
  "company_id" varchar(64) NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "type" varchar(24) NOT NULL DEFAULT 'department',
  "label" varchar(60) NOT NULL,
  "phone" varchar(32) NOT NULL,
  "email" varchar(254),
  "is_whatsapp" boolean NOT NULL DEFAULT false,
  "is_public" boolean NOT NULL DEFAULT true,
  "sort_order" integer NOT NULL DEFAULT 0,
  "deleted_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_company_contacts_company_id"
  ON "company_contacts" ("company_id");

CREATE INDEX IF NOT EXISTS "idx_company_contacts_sort_order"
  ON "company_contacts" ("company_id", "sort_order");

CREATE TABLE IF NOT EXISTS "company_people" (
  "id" varchar(64) PRIMARY KEY,
  "company_id" varchar(64) NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "position" varchar(80) NOT NULL,
  "name" varchar(128) NOT NULL,
  "phone" varchar(32),
  "email" varchar(254),
  "photo_url" text,
  "is_public" boolean NOT NULL DEFAULT true,
  "sort_order" integer NOT NULL DEFAULT 0,
  "deleted_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_company_people_company_id"
  ON "company_people" ("company_id");

CREATE INDEX IF NOT EXISTS "idx_company_people_sort_order"
  ON "company_people" ("company_id", "sort_order");
