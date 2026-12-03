-- Idempotent migration: Company Details + Employee Business Profiles
-- Safe to run multiple times without duplicating rows.

CREATE TABLE IF NOT EXISTS "companies" (
  "id" varchar(64) PRIMARY KEY NOT NULL,
  "business_account_id" text NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "name" varchar(128) NOT NULL,
  "tagline" varchar(100),
  "industry" varchar(100),
  "logo_url" text,
  "cover_url" text,
  "brand_color" varchar(7),
  "about" text,
  "founded_year" integer,
  "main_phone" varchar(32),
  "general_email" varchar(254),
  "website" varchar(2048),
  "address_line1" varchar(255),
  "address_line2" varchar(255),
  "city" varchar(100),
  "state" varchar(100),
  "pincode" varchar(16),
  "country" varchar(100) NOT NULL DEFAULT 'India',
  "business_hours" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "gst_number" varchar(15),
  "social_links" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "deleted_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "company_branches" (
  "id" varchar(64) PRIMARY KEY NOT NULL,
  "company_id" varchar(64) NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "name" varchar(80) NOT NULL,
  "address" varchar(200),
  "city" varchar(100),
  "phone" varchar(32),
  "maps_url" varchar(2048),
  "sort_order" integer NOT NULL DEFAULT 0,
  "deleted_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_company_branches_company_id" ON "company_branches" ("company_id");

CREATE TABLE IF NOT EXISTS "company_ventures" (
  "id" varchar(64) PRIMARY KEY NOT NULL,
  "company_id" varchar(64) NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "name" varchar(80) NOT NULL,
  "role" varchar(100),
  "logo_url" text,
  "description" text,
  "website_url" varchar(2048),
  "sort_order" integer NOT NULL DEFAULT 0,
  "deleted_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_company_ventures_company_id" ON "company_ventures" ("company_id");

CREATE TABLE IF NOT EXISTS "company_catalogue_items" (
  "id" varchar(64) PRIMARY KEY NOT NULL,
  "company_id" varchar(64) NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "type" varchar(32) NOT NULL DEFAULT 'product',
  "title" varchar(80) NOT NULL,
  "description" varchar(300),
  "price" numeric(12, 2),
  "currency" varchar(8) NOT NULL DEFAULT 'INR',
  "image_url" text,
  "action_url" varchar(2048),
  "action_label" varchar(64) NOT NULL DEFAULT 'Enquire',
  "sort_order" integer NOT NULL DEFAULT 0,
  "deleted_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "idx_company_catalogue_items_company_id" ON "company_catalogue_items" ("company_id");

ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "company_id" varchar(64) REFERENCES "companies"("id") ON DELETE SET NULL;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "assigned_team_member_id" varchar(64) REFERENCES "team_members"("id") ON DELETE SET NULL;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "designation" varchar(80);
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "department" varchar(60);
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "employee_code" varchar(64);
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "direct_phone" varchar(32);
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "work_email" varchar(254);
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "phone_extension" varchar(6);
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "personal_socials" jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "location_override" varchar(255);
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "visibility" jsonb NOT NULL DEFAULT '{"showAbout":true,"showBranches":true,"showVentures":true,"showCatalogue":true,"showCompanySocials":true,"showBusinessHours":true,"showGst":true}'::jsonb;

CREATE INDEX IF NOT EXISTS "idx_profiles_company_id" ON "profiles" ("company_id");
CREATE INDEX IF NOT EXISTS "idx_profiles_assigned_team_member_id" ON "profiles" ("assigned_team_member_id");
CREATE INDEX IF NOT EXISTS "idx_profiles_slug" ON "profiles" ("slug");

-- Backfill: 1 company row per existing business account from its primary business profile
INSERT INTO "companies" (
  "id",
  "business_account_id",
  "name",
  "tagline",
  "logo_url",
  "cover_url",
  "about",
  "main_phone",
  "general_email",
  "website",
  "address_line1",
  "social_links",
  "created_at",
  "updated_at"
)
SELECT
  'cmp_' || md5(u.id),
  u.id,
  COALESCE(NULLIF(TRIM(p.display_name), ''), NULLIF(TRIM(u.business), ''), NULLIF(TRIM(u.name), ''), 'Company'),
  LEFT(NULLIF(TRIM(p.headline), ''), 100),
  p.avatar_url,
  p.cover_url,
  p.bio,
  LEFT(NULLIF(TRIM(p.phone), ''), 32),
  LEFT(NULLIF(TRIM(p.email), ''), 254),
  LEFT(NULLIF(TRIM(p.website), ''), 2048),
  LEFT(NULLIF(TRIM(COALESCE(p.address, p.location)), ''), 255),
  COALESCE(p.social_links, '[]'::jsonb),
  now(),
  now()
FROM "users" u
LEFT JOIN LATERAL (
  SELECT pr.*
  FROM "profiles" pr
  WHERE pr.owner_id = u.id
    AND pr.profile_type = 'business'
    AND pr.deleted_at IS NULL
  ORDER BY (pr.status = 'PUBLISHED') DESC, pr.created_at ASC
  LIMIT 1
) p ON true
WHERE (
  LOWER(COALESCE(u.account_type, '')) = 'business'
  OR EXISTS (
    SELECT 1 FROM "profiles" pr2
    WHERE pr2.owner_id = u.id AND pr2.profile_type = 'business' AND pr2.deleted_at IS NULL
  )
)
ON CONFLICT ("business_account_id") DO NOTHING;

-- Backfill: link existing business profiles to their account's company_id and sync assigned_team_member_id
UPDATE "profiles" pr
SET "company_id" = c.id
FROM "companies" c
WHERE pr.owner_id = c.business_account_id
  AND pr.profile_type = 'business'
  AND pr.company_id IS NULL;

UPDATE "profiles" pr
SET "assigned_team_member_id" = tm.id,
    "designation" = COALESCE(pr.designation, LEFT(tm.designation, 80)),
    "employee_code" = COALESCE(pr.employee_code, tm.employee_id)
FROM "team_members" tm
WHERE tm.profile_id = pr.id
  AND pr.profile_type = 'business'
  AND pr.assigned_team_member_id IS NULL;

-- Backfill: copy existing profile_businesses into company_ventures (idempotent deterministic IDs)
INSERT INTO "company_ventures" (
  "id",
  "company_id",
  "name",
  "role",
  "logo_url",
  "description",
  "website_url",
  "sort_order",
  "created_at",
  "updated_at"
)
SELECT
  'cv_' || md5(pb.id),
  pr.company_id,
  LEFT(COALESCE(NULLIF(TRIM(pb.name), ''), 'Venture'), 80),
  LEFT(NULLIF(TRIM(pb.tagline), ''), 100),
  pb.logo_url,
  pb.description,
  LEFT(NULLIF(TRIM(pb.website), ''), 2048),
  COALESCE(pb.display_order, 0),
  pb.created_at,
  pb.updated_at
FROM "profile_businesses" pb
JOIN "profiles" pr ON pr.id = pb.profile_id
WHERE pr.profile_type = 'business'
  AND pr.company_id IS NOT NULL
  AND pr.deleted_at IS NULL
ON CONFLICT ("id") DO NOTHING;

-- Backfill: copy existing profile_catalogue_items into company_catalogue_items (idempotent deterministic IDs)
INSERT INTO "company_catalogue_items" (
  "id",
  "company_id",
  "type",
  "title",
  "description",
  "price",
  "currency",
  "image_url",
  "action_url",
  "action_label",
  "sort_order",
  "created_at",
  "updated_at"
)
SELECT
  'cci_' || md5(pci.id),
  pr.company_id,
  CASE WHEN LOWER(COALESCE(pci.type, 'product')) = 'service' THEN 'service' ELSE 'product' END,
  LEFT(COALESCE(NULLIF(TRIM(pci.title), ''), 'Item'), 80),
  LEFT(NULLIF(TRIM(pci.description), ''), 300),
  CASE
    WHEN pci.price ~ '^[0-9]+(\.[0-9]{1,2})?$' THEN pci.price::numeric(12, 2)
    ELSE NULL
  END,
  COALESCE(NULLIF(TRIM(pci.currency), ''), 'INR'),
  pci.image_url,
  LEFT(NULLIF(TRIM(pci.action_url), ''), 2048),
  COALESCE(NULLIF(TRIM(pci.action_label), ''), 'Enquire'),
  COALESCE(pci.display_order, 0),
  pci.created_at,
  pci.updated_at
FROM "profile_catalogue_items" pci
JOIN "profiles" pr ON pr.id = pci.profile_id
WHERE pr.profile_type = 'business'
  AND pr.company_id IS NULL IS FALSE
  AND pr.deleted_at IS NULL
ON CONFLICT ("id") DO NOTHING;
