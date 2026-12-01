-- 0040_shipping_settings.sql
-- Global Shipping & Delivery Settings (default FREE shipping ₹0 for all orders)

CREATE TABLE IF NOT EXISTS "shipping_settings" (
  "id" varchar(64) PRIMARY KEY DEFAULT 'default',
  "shipping_enabled" boolean NOT NULL DEFAULT true,
  "default_shipping_charge" real NOT NULL DEFAULT 0,
  "free_shipping_enabled" boolean NOT NULL DEFAULT true,
  "free_shipping_threshold" real NOT NULL DEFAULT 0,
  "min_order_amount" real,
  "max_order_amount" real,
  "min_shipping_charge" real NOT NULL DEFAULT 0,
  "max_shipping_charge" real NOT NULL DEFAULT 0,
  "updated_by" text REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

INSERT INTO "shipping_settings" (
  "id",
  "shipping_enabled",
  "default_shipping_charge",
  "free_shipping_enabled",
  "free_shipping_threshold",
  "min_order_amount",
  "max_order_amount",
  "min_shipping_charge",
  "max_shipping_charge"
)
VALUES ('default', true, 0, true, 0, NULL, NULL, 0, 0)
ON CONFLICT ("id") DO NOTHING;
