-- Migration 0051: Plans & Subscriptions Performance Indexes
-- Ensures fast filtering and aggregation for plans, subscribers, and expiry checks.

CREATE UNIQUE INDEX IF NOT EXISTS "idx_plans_code_unique" ON "plans" ("code") WHERE "code" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_plans_status_account_type" ON "plans" ("is_active", "account_type", "is_public", "display_order");
CREATE INDEX IF NOT EXISTS "idx_tenant_subscriptions_status" ON "tenant_subscriptions" ("status");
CREATE INDEX IF NOT EXISTS "idx_tenant_subscriptions_plan_id" ON "tenant_subscriptions" ("plan_id");
CREATE INDEX IF NOT EXISTS "idx_tenant_subscriptions_user_id" ON "tenant_subscriptions" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_tenant_subscriptions_valid_until" ON "tenant_subscriptions" ("valid_until");
