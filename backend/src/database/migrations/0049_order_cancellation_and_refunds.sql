-- Migration 0049: Order Cancellation & Automatic Razorpay Refunds
-- Adds cancellation metadata and refund tracking columns to orders,
-- plus an idempotent order_refunds audit table.

ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "cancellation_reason" text,
  ADD COLUMN IF NOT EXISTS "cancellation_note" text,
  ADD COLUMN IF NOT EXISTS "cancelled_at" timestamp,
  ADD COLUMN IF NOT EXISTS "cancelled_by" text,
  ADD COLUMN IF NOT EXISTS "refund_status" varchar(32),
  ADD COLUMN IF NOT EXISTS "refund_amount" real,
  ADD COLUMN IF NOT EXISTS "razorpay_refund_id" varchar(128),
  ADD COLUMN IF NOT EXISTS "refund_initiated_at" timestamp,
  ADD COLUMN IF NOT EXISTS "refund_processed_at" timestamp,
  ADD COLUMN IF NOT EXISTS "refund_failure_reason" text,
  ADD COLUMN IF NOT EXISTS "refund_method" varchar(64);

CREATE TABLE IF NOT EXISTS "order_refunds" (
  "id" varchar(64) PRIMARY KEY NOT NULL,
  "order_id" varchar(64) NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "payment_id" varchar(64) REFERENCES "payments"("id") ON DELETE SET NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "gateway" varchar(32) NOT NULL DEFAULT 'razorpay',
  "gateway_payment_id" varchar(128),
  "gateway_refund_id" varchar(128),
  "idempotency_key" varchar(128) NOT NULL UNIQUE,
  "amount" real NOT NULL,
  "currency" varchar(8) NOT NULL DEFAULT 'INR',
  "status" varchar(32) NOT NULL DEFAULT 'PENDING',
  "speed_processed" varchar(32),
  "failure_reason" text,
  "gateway_response" jsonb,
  "initiated_at" timestamp NOT NULL DEFAULT now(),
  "processed_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "idx_order_refunds_order_id" ON "order_refunds" ("order_id");
CREATE INDEX IF NOT EXISTS "idx_order_refunds_gateway_refund_id" ON "order_refunds" ("gateway_refund_id");
