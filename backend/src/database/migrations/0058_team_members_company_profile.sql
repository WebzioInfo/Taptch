-- Migration 0058: Add show_on_company_profile and sort_order to team_members

ALTER TABLE "team_members"
  ADD COLUMN IF NOT EXISTS "show_on_company_profile" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "sort_order" integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "idx_team_members_company_sort"
  ON "team_members" ("business_account_id", "sort_order", "created_at");
