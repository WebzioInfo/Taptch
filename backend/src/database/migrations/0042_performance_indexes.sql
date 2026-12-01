-- Migration 0042: Performance indexes for orders, payments, products, variants, profiles, cards, and support tickets
-- Rollback:
--   DROP INDEX IF EXISTS idx_orders_user_created_at;
--   DROP INDEX IF EXISTS idx_orders_status_created_at;
--   DROP INDEX IF EXISTS idx_payments_gateway_order_id;
--   DROP INDEX IF EXISTS idx_card_product_variants_product_id;
--   DROP INDEX IF EXISTS idx_card_products_is_active;
--   DROP INDEX IF EXISTS idx_profiles_owner_active;
--   DROP INDEX IF EXISTS idx_support_tickets_user_status;
--   DROP INDEX IF EXISTS idx_purchased_cards_user_status;

CREATE INDEX IF NOT EXISTS "idx_orders_user_created_at"
  ON "orders" ("user_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "idx_orders_status_created_at"
  ON "orders" ("order_status", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "idx_payments_gateway_order_id"
  ON "payments" ("gateway_order_id")
  WHERE "gateway_order_id" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_card_product_variants_product_id"
  ON "card_product_variants" ("product_id");

CREATE INDEX IF NOT EXISTS "idx_card_products_is_active"
  ON "card_products" ("id")
  WHERE "is_active" = true;

CREATE INDEX IF NOT EXISTS "idx_profiles_owner_active"
  ON "profiles" ("owner_id")
  WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "idx_support_tickets_user_status"
  ON "support_tickets" ("user_id", "status");

CREATE INDEX IF NOT EXISTS "idx_purchased_cards_user_status"
  ON "purchased_cards" ("user_id", "status");
