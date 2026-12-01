-- 0039_coupons_and_redemptions.sql
-- Coupon Code Management & Atomic Single/Multi-Use Redemption System

CREATE TABLE IF NOT EXISTS "coupons" (
  "id" varchar(64) PRIMARY KEY,
  "code" varchar(64) NOT NULL UNIQUE,
  "description" text,
  "discount_type" varchar(32) NOT NULL DEFAULT 'PERCENTAGE',
  "discount_value" real NOT NULL,
  "max_discount_amount" real,
  "min_order_amount" real,
  "usage_type" varchar(32) NOT NULL DEFAULT 'MULTIPLE_USE',
  "usage_limit" integer,
  "used_count" integer NOT NULL DEFAULT 0,
  "expires_at" timestamptz NOT NULL,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_by" text REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "idx_coupons_code" ON "coupons" ("code");
CREATE INDEX IF NOT EXISTS "idx_coupons_active_expires" ON "coupons" ("is_active", "expires_at");

CREATE TABLE IF NOT EXISTS "coupon_redemptions" (
  "id" varchar(64) PRIMARY KEY,
  "coupon_id" varchar(64) NOT NULL REFERENCES "coupons"("id") ON DELETE CASCADE,
  "order_id" varchar(64) NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "coupon_code" varchar(64) NOT NULL,
  "original_amount" real NOT NULL,
  "discount_amount" real NOT NULL,
  "final_amount" real NOT NULL,
  "redeemed_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "idx_coupon_redemptions_order_unique" ON "coupon_redemptions" ("order_id");
CREATE INDEX IF NOT EXISTS "idx_coupon_redemptions_coupon_redeemed" ON "coupon_redemptions" ("coupon_id", "redeemed_at");

ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "discount_amount" real NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "coupon_id" varchar(64),
  ADD COLUMN IF NOT EXISTS "coupon_code" varchar(64),
  ADD COLUMN IF NOT EXISTS "original_total_amount" real;
