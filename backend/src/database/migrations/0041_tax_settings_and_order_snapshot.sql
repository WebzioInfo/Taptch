-- 0041_tax_settings_and_order_snapshot.sql
-- Global Tax & GST Settings (default GST OFF, 0%) + Order Tax Snapshot Columns

CREATE TABLE IF NOT EXISTS "tax_settings" (
  "id" varchar(64) PRIMARY KEY DEFAULT 'default',
  "gst_enabled" boolean NOT NULL DEFAULT false,
  "gst_rate" real NOT NULL DEFAULT 0,
  "tax_method" varchar(16) NOT NULL DEFAULT 'exclusive',
  "tax_label" varchar(32) NOT NULL DEFAULT 'GST',
  "gstin" varchar(32),
  "updated_by" text REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

INSERT INTO "tax_settings" (
  "id",
  "gst_enabled",
  "gst_rate",
  "tax_method",
  "tax_label",
  "gstin"
)
VALUES ('default', false, 0, 'exclusive', 'GST', NULL)
ON CONFLICT ("id") DO NOTHING;

ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "tax_rate" real,
  ADD COLUMN IF NOT EXISTS "tax_method" varchar(16),
  ADD COLUMN IF NOT EXISTS "tax_label" varchar(32);
