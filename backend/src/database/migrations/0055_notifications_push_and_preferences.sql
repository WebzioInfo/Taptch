-- Extend user_notifications with category, action_url, dedupe_key, read_at, recipient_role
ALTER TABLE user_notifications ADD COLUMN IF NOT EXISTS recipient_role VARCHAR(32) NOT NULL DEFAULT 'user';
ALTER TABLE user_notifications ADD COLUMN IF NOT EXISTS category VARCHAR(32) NOT NULL DEFAULT 'system';
ALTER TABLE user_notifications ADD COLUMN IF NOT EXISTS action_url TEXT;
ALTER TABLE user_notifications ADD COLUMN IF NOT EXISTS dedupe_key VARCHAR(191);
ALTER TABLE user_notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_created
  ON user_notifications (user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_notifications_dedupe
  ON user_notifications (user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

-- Multi-device Web Push subscriptions (VAPID)
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id VARCHAR(64) PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  device_name VARCHAR(160),
  user_agent TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
  ON push_subscriptions (user_id, is_active);

CREATE UNIQUE INDEX IF NOT EXISTS idx_push_subscriptions_user_endpoint
  ON push_subscriptions (user_id, endpoint);

-- Per-user notification channel & category preferences
CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  push_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_orders BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_payments BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_support BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_account BOOLEAN NOT NULL DEFAULT TRUE,
  push_orders BOOLEAN NOT NULL DEFAULT TRUE,
  push_payments BOOLEAN NOT NULL DEFAULT TRUE,
  push_support BOOLEAN NOT NULL DEFAULT TRUE,
  push_account BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
