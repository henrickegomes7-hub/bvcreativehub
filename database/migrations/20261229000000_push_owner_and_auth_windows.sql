BEGIN;
CREATE TABLE IF NOT EXISTS app_auth_rate_windows (
  client_key CHAR(64) PRIMARY KEY,
  hits INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS app_auth_window_expiry ON app_auth_rate_windows(expires_at);
CREATE TABLE IF NOT EXISTS app_push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, endpoint)
);
-- Ambiguous legacy subscriptions must register again from the signed-in browser.
DELETE FROM app_push_subscriptions
WHERE endpoint IN (SELECT endpoint FROM app_push_subscriptions GROUP BY endpoint HAVING count(*) > 1);
CREATE UNIQUE INDEX IF NOT EXISTS app_push_endpoint_owner ON app_push_subscriptions(endpoint);
COMMIT;
