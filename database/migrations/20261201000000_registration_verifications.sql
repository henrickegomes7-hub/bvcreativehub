CREATE TABLE IF NOT EXISTS app_registration_verifications (
  email VARCHAR(254) PRIMARY KEY,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL
);
