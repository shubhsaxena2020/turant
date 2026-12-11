CREATE TABLE users (
  id uuid PRIMARY KEY, email text NOT NULL UNIQUE CHECK (email = lower(email)),
  name text NOT NULL, password_hash text NOT NULL, token_version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE profiles (
  user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  phone text NOT NULL DEFAULT '', state text NOT NULL DEFAULT '', city text NOT NULL DEFAULT '',
  bank text NOT NULL DEFAULT '', speech_lang text NOT NULL DEFAULT 'en-IN', voice_on boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE refresh_tokens (
  id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, family_id uuid NOT NULL,
  token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL, used_at timestamptz, revoked_at timestamptz
);
CREATE INDEX refresh_family ON refresh_tokens(family_id);
CREATE INDEX refresh_user ON refresh_tokens(user_id);
CREATE TABLE rate_limits (bucket text NOT NULL, attempted_at timestamptz NOT NULL);
CREATE INDEX rate_window ON rate_limits(bucket, attempted_at);
CREATE INDEX rate_expiry ON rate_limits(attempted_at);
