-- Add stable tax invoice number and issued timestamp to orders
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS invoice_number VARCHAR(64),
  ADD COLUMN IF NOT EXISTS invoice_issued_at TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_invoice_number_unique
  ON orders (invoice_number)
  WHERE invoice_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_id_invoice
  ON orders (id);
