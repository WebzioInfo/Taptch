-- Migration 0046: Add users.active_profile_id (nullable FK to profiles, ON DELETE SET NULL)
-- Rollback:
--   DROP INDEX IF EXISTS idx_users_active_profile_id;
--   ALTER TABLE users DROP COLUMN IF EXISTS active_profile_id;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "active_profile_id" varchar(64) REFERENCES "profiles"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_users_active_profile_id"
  ON "users" ("active_profile_id");

-- Backfill users.active_profile_id from existing active personal profiles
UPDATE "users" u
SET "active_profile_id" = p."id"
FROM "profiles" p
WHERE p."owner_id" = u."id"
  AND p."profile_type" = 'personal'
  AND p."is_active" = true
  AND p."deleted_at" IS NULL
  AND u."active_profile_id" IS NULL;
