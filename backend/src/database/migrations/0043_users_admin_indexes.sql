-- Migration 0043: Admin Users listing & filtering indexes
-- Rollback:
--   DROP INDEX IF EXISTS idx_users_created_at_id;
--   DROP INDEX IF EXISTS idx_users_status;
--   DROP INDEX IF EXISTS idx_users_system_role;

CREATE INDEX IF NOT EXISTS "idx_users_created_at_id"
  ON "users" ("created_at" DESC, "id" DESC);

CREATE INDEX IF NOT EXISTS "idx_users_status"
  ON "users" ("status");

CREATE INDEX IF NOT EXISTS "idx_users_system_role"
  ON "users" ("system_role");
