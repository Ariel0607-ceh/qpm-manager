CREATE TABLE IF NOT EXISTS qpm_collection (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  revision integer NOT NULL CHECK (revision > 0),
  surahs jsonb NOT NULL CHECK (jsonb_typeof(surahs) = 'array')
);

CREATE TABLE IF NOT EXISTS qpm_admin_session (
  token_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
