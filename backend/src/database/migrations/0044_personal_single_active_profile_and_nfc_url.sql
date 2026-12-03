-- Migration 0044: Personal Account Single Active Profile & Unified NFC URL
-- Rollback:
--   DROP INDEX IF EXISTS idx_profiles_one_active_personal;
--   ALTER TABLE profiles DROP COLUMN IF EXISTS is_active;
--   ALTER TABLE users DROP COLUMN IF EXISTS personal_nfc_token;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "personal_nfc_token" varchar(32) UNIQUE;

ALTER TABLE "profiles"
  ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT false;

-- Enforce at most ONE active personal profile per owner_id
CREATE UNIQUE INDEX IF NOT EXISTS "idx_profiles_one_active_personal"
  ON "profiles" ("owner_id")
  WHERE "profile_type" = 'personal' AND "is_active" = true AND "deleted_at" IS NULL;

-- Backfill: mark the most recently updated published personal profile as active for users who have none active
WITH ranked AS (
  SELECT
    p.id,
    p.owner_id,
    ROW_NUMBER() OVER (
      PARTITION BY p.owner_id
      ORDER BY
        CASE WHEN p.status IN ('PUBLISHED', 'ACTIVE', 'APPROVED') THEN 0 ELSE 1 END,
        p.updated_at DESC,
        p.created_at DESC
    ) AS rn
  FROM "profiles" p
  WHERE p.profile_type = 'personal'
    AND p.deleted_at IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM "profiles" p2
      WHERE p2.owner_id = p.owner_id
        AND p2.profile_type = 'personal'
        AND p2.is_active = true
        AND p2.deleted_at IS NULL
    )
)
UPDATE "profiles"
SET "is_active" = true
WHERE "id" IN (SELECT id FROM ranked WHERE rn = 1);
