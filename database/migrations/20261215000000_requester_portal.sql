BEGIN;

CREATE TABLE IF NOT EXISTS app_portal_content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('campaign', 'announcement')),
  state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published', 'archived')),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 6000),
  category TEXT NOT NULL CHECK (length(category) BETWEEN 1 AND 80),
  guidance TEXT NOT NULL DEFAULT '' CHECK (length(guidance) <= 4000),
  starts_on DATE,
  ends_on DATE,
  featured BOOLEAN NOT NULL DEFAULT false,
  cover_image BYTEA,
  notify BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (kind <> 'campaign' OR (starts_on IS NOT NULL AND ends_on IS NOT NULL AND ends_on >= starts_on))
);
CREATE INDEX IF NOT EXISTS app_portal_content_listing ON app_portal_content(kind, state, starts_on, ends_on);
ALTER TABLE app_portal_content ADD COLUMN IF NOT EXISTS cover_image BYTEA;

CREATE TABLE IF NOT EXISTS app_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  request_id UUID REFERENCES creative_requests(id) ON DELETE CASCADE,
  source_key TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  UNIQUE (user_id, source_key)
);
ALTER TABLE app_notifications ALTER COLUMN request_id DROP NOT NULL;
ALTER TABLE app_notifications ADD COLUMN IF NOT EXISTS portal_content_id UUID REFERENCES app_portal_content(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS app_notifications_user_order ON app_notifications(user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS app_notifications_unread ON app_notifications(user_id) WHERE read_at IS NULL;

ALTER TABLE app_users ADD COLUMN IF NOT EXISTS portal_theme TEXT CHECK (portal_theme IN ('light', 'dark'));
COMMIT;
