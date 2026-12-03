-- Migration 0045: Backfill permanent personal_nfc_token for existing personal users
-- and align existing personal purchased_cards.nfc_url to the canonical account URL.
-- Preserves card_code and redirect_token on all rows for backward compatibility.
-- Does NOT modify Business Account cards (organization_id IS NOT NULL or account_type = 'business').

UPDATE "users"
SET "personal_nfc_token" = lower(substr(md5("id" || ':' || "email"), 1, 8))
WHERE "personal_nfc_token" IS NULL
  AND lower(coalesce("account_type", 'personal')) <> 'business'
  AND coalesce(trim("business"), '') = ''
  AND NOT EXISTS (
    SELECT 1 FROM "members" m WHERE m."user_id" = "users"."id"
  );

UPDATE "purchased_cards" pc
SET "nfc_url" = 'https://taptch.com/' || u."personal_nfc_token",
    "updated_at" = now()
FROM "users" u
WHERE pc."user_id" = u."id"
  AND pc."organization_id" IS NULL
  AND u."personal_nfc_token" IS NOT NULL
  AND lower(coalesce(u."account_type", 'personal')) <> 'business'
  AND pc."nfc_url" IS DISTINCT FROM ('https://taptch.com/' || u."personal_nfc_token");
