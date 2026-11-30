-- Backfill legacy users with NULL account_type based on authoritative relationships
-- Preserves existing 'personal' and 'business' values; idempotent.

UPDATE "users" u
SET "account_type" = 'business',
    "updated_at" = NOW()
WHERE (u."account_type" IS NULL OR trim(u."account_type") = '')
  AND (
    (u."business" IS NOT NULL AND trim(u."business") <> '')
    OR EXISTS (
      SELECT 1 FROM "members" m WHERE m."user_id" = u."id"
    )
    OR EXISTS (
      SELECT 1 FROM "profiles" p
      WHERE p."owner_id" = u."id"
        AND lower(p."profile_type") = 'business'
        AND upper(coalesce(p."status", '')) <> 'DELETED'
        AND p."deleted_at" IS NULL
    )
  );

UPDATE "users"
SET "account_type" = 'personal',
    "updated_at" = NOW()
WHERE "account_type" IS NULL OR trim("account_type") = '';

UPDATE "users"
SET "account_type" = lower(trim("account_type"))
WHERE "account_type" IN ('PERSONAL', 'BUSINESS', 'Personal', 'Business');
