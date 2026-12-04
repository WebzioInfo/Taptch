-- Migration 0050: Complete Plans & Subscription Management System
-- Extends plans and tenant_subscriptions without deleting or overwriting existing records.

ALTER TABLE "plans"
  ADD COLUMN IF NOT EXISTS "code" varchar(64),
  ADD COLUMN IF NOT EXISTS "detailed_description" text,
  ADD COLUMN IF NOT EXISTS "account_type" varchar(16) NOT NULL DEFAULT 'BOTH',
  ADD COLUMN IF NOT EXISTS "price" real NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "currency" varchar(8) NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS "billing_type" varchar(16) NOT NULL DEFAULT 'FREE',
  ADD COLUMN IF NOT EXISTS "billing_duration" integer,
  ADD COLUMN IF NOT EXISTS "trial_days" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "is_public" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "is_featured" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "display_order" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "limits" jsonb,
  ADD COLUMN IF NOT EXISTS "features" jsonb,
  ADD COLUMN IF NOT EXISTS "settings" jsonb,
  ADD COLUMN IF NOT EXISTS "admin_notes" text,
  ADD COLUMN IF NOT EXISTS "updated_at" timestamp NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS "idx_plans_code_unique" ON "plans" ("code") WHERE "code" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_plans_account_type_active" ON "plans" ("account_type", "is_active", "display_order");

ALTER TABLE "tenant_subscriptions"
  ADD COLUMN IF NOT EXISTS "start_date" timestamp NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS "renewal_enabled" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "assignment_type" varchar(16) NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN IF NOT EXISTS "assignment_reason" text,
  ADD COLUMN IF NOT EXISTS "plan_snapshot" jsonb,
  ADD COLUMN IF NOT EXISTS "cancelled_at" timestamp;

CREATE INDEX IF NOT EXISTS "idx_tenant_subscriptions_user_status" ON "tenant_subscriptions" ("user_id", "status");
CREATE INDEX IF NOT EXISTS "idx_tenant_subscriptions_plan_id" ON "tenant_subscriptions" ("plan_id");

-- Safe backfill for existing seeded plans (only fills NULL code/limits/features/settings)
UPDATE "plans"
SET "code" = UPPER("id")
WHERE "code" IS NULL;

UPDATE "plans"
SET
  "account_type" = CASE
    WHEN "id" IN ('business', 'enterprise') THEN 'BUSINESS'
    WHEN "id" IN ('free', 'nano', 'micro', 'pro') THEN 'PERSONAL'
    ELSE 'BOTH'
  END,
  "price" = CASE
    WHEN "id" IN ('free', 'nano') THEN 0
    WHEN "id" = 'micro' THEN 499
    WHEN "id" = 'pro' THEN 999
    WHEN "id" = 'mini' THEN 1499
    WHEN "id" = 'business' THEN 2499
    WHEN "id" = 'max' THEN 3999
    WHEN "id" = 'enterprise' THEN 9999
    ELSE "price"
  END,
  "billing_type" = CASE
    WHEN "id" IN ('free', 'nano') THEN 'FREE'
    ELSE 'YEARLY'
  END,
  "billing_duration" = CASE
    WHEN "id" IN ('free', 'nano') THEN NULL
    ELSE 12
  END,
  "display_order" = CASE
    WHEN "id" = 'free' THEN 1
    WHEN "id" = 'nano' THEN 2
    WHEN "id" = 'micro' THEN 3
    WHEN "id" = 'pro' THEN 4
    WHEN "id" = 'mini' THEN 5
    WHEN "id" = 'business' THEN 6
    WHEN "id" = 'max' THEN 7
    WHEN "id" = 'enterprise' THEN 8
    ELSE "display_order"
  END,
  "settings" = COALESCE(
    "settings",
    CASE
      WHEN "id" IN ('free', 'nano') THEN '{"renewalEnabled":false}'::jsonb
      ELSE '{"renewalEnabled":true}'::jsonb
    END
  )
WHERE "limits" IS NULL;

-- Backfill structured limits for existing seeded plans where limits IS NULL
UPDATE "plans"
SET "limits" = CASE
  WHEN "id" IN ('free', 'nano') THEN '{"profiles":1,"nfcCards":1,"teamMembers":0,"businesses":0,"galleryItems":0,"catalogueItems":0,"videos":0,"customTemplates":0}'::jsonb
  WHEN "id" = 'micro' THEN '{"profiles":3,"nfcCards":3,"teamMembers":0,"businesses":1,"galleryItems":5,"catalogueItems":0,"videos":0,"customTemplates":0}'::jsonb
  WHEN "id" = 'pro' THEN '{"profiles":3,"nfcCards":2,"teamMembers":1,"businesses":1,"galleryItems":15,"catalogueItems":5,"videos":2,"customTemplates":2}'::jsonb
  WHEN "id" = 'mini' THEN '{"profiles":10,"nfcCards":10,"teamMembers":5,"businesses":3,"galleryItems":15,"catalogueItems":10,"videos":3,"customTemplates":3}'::jsonb
  WHEN "id" = 'business' THEN '{"profiles":10,"nfcCards":5,"teamMembers":10,"businesses":3,"galleryItems":30,"catalogueItems":25,"videos":5,"customTemplates":5}'::jsonb
  WHEN "id" = 'max' THEN '{"profiles":100,"nfcCards":100,"teamMembers":25,"businesses":10,"galleryItems":50,"catalogueItems":50,"videos":10,"customTemplates":10}'::jsonb
  WHEN "id" = 'enterprise' THEN '{"profiles":-1,"nfcCards":-1,"teamMembers":-1,"businesses":-1,"galleryItems":-1,"catalogueItems":-1,"videos":-1,"customTemplates":-1}'::jsonb
  ELSE '{"profiles":1,"nfcCards":1,"teamMembers":0,"businesses":0,"galleryItems":0,"catalogueItems":0,"videos":0,"customTemplates":0}'::jsonb
END
WHERE "limits" IS NULL;

-- Backfill structured features for existing seeded plans where features IS NULL
UPDATE "plans"
SET "features" = CASE
  WHEN "id" IN ('free', 'nano') THEN '{"profileCreation":true,"multipleProfiles":false,"advancedTemplates":false,"customBranding":false,"customProfileUrl":true,"profileSeo":true,"companyProfile":false,"teamManagement":false,"multipleTeamMembers":false,"teamLeadCapture":false,"companyBranding":false,"bulkProvisioning":false,"productCatalogue":false,"imageGallery":false,"videoSupport":false,"brochureDownload":false,"servicesSection":false,"socialLinks":true,"leadCapture":false,"contactDownloads":true,"analytics":true,"advancedAnalytics":false,"googleReviewLinks":false,"customQr":true,"standardSupport":true,"prioritySupport":false,"dedicatedSupport":false}'::jsonb
  WHEN "id" IN ('micro', 'pro') THEN '{"profileCreation":true,"multipleProfiles":true,"advancedTemplates":true,"customBranding":true,"customProfileUrl":true,"profileSeo":true,"companyProfile":false,"teamManagement":false,"multipleTeamMembers":false,"teamLeadCapture":false,"companyBranding":false,"bulkProvisioning":false,"productCatalogue":false,"imageGallery":true,"videoSupport":false,"brochureDownload":false,"servicesSection":false,"socialLinks":true,"leadCapture":true,"contactDownloads":true,"analytics":true,"advancedAnalytics":false,"googleReviewLinks":false,"customQr":true,"standardSupport":true,"prioritySupport":false,"dedicatedSupport":false}'::jsonb
  WHEN "id" IN ('mini', 'business') THEN '{"profileCreation":true,"multipleProfiles":true,"advancedTemplates":true,"customBranding":true,"customProfileUrl":true,"profileSeo":true,"companyProfile":true,"teamManagement":true,"multipleTeamMembers":true,"teamLeadCapture":true,"companyBranding":true,"bulkProvisioning":false,"productCatalogue":true,"imageGallery":true,"videoSupport":true,"brochureDownload":false,"servicesSection":true,"socialLinks":true,"leadCapture":true,"contactDownloads":true,"analytics":true,"advancedAnalytics":true,"googleReviewLinks":true,"customQr":true,"standardSupport":true,"prioritySupport":true,"dedicatedSupport":false}'::jsonb
  ELSE '{"profileCreation":true,"multipleProfiles":true,"advancedTemplates":true,"customBranding":true,"customProfileUrl":true,"profileSeo":true,"companyProfile":true,"teamManagement":true,"multipleTeamMembers":true,"teamLeadCapture":true,"companyBranding":true,"bulkProvisioning":true,"productCatalogue":true,"imageGallery":true,"videoSupport":true,"brochureDownload":true,"servicesSection":true,"socialLinks":true,"leadCapture":true,"contactDownloads":true,"analytics":true,"advancedAnalytics":true,"googleReviewLinks":true,"customQr":true,"standardSupport":true,"prioritySupport":true,"dedicatedSupport":true}'::jsonb
END
WHERE "features" IS NULL;
