-- Admin: site-wide feature switches, per-person overrides, and an activity log.
-- Who is an admin is not stored here: it is the ADMIN_EMAILS setting on the server.
SET search_path TO wnp;

-- Site-wide switch per feature. A missing row means the feature is on.
CREATE TABLE IF NOT EXISTS feature_setting (
    key         TEXT PRIMARY KEY CHECK (key ~ '^[a-z_]{2,32}$'),
    enabled     BOOLEAN NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by  TEXT
);

-- One person's override of a feature (or of 'access', the whole account). No row: the site-wide setting applies.
CREATE TABLE IF NOT EXISTS user_feature (
    user_id     UUID NOT NULL,
    key         TEXT NOT NULL CHECK (key ~ '^[a-z_]{2,32}$'),
    enabled     BOOLEAN NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by  TEXT,
    PRIMARY KEY (user_id, key)
);

-- What people do: sign-ins, pages opened, settings changed. Kept 90 days (pruned by the daily run).
CREATE TABLE IF NOT EXISTS activity (
    id       BIGSERIAL PRIMARY KEY,
    at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    user_id  UUID,
    email    TEXT CHECK (length(email) <= 254),
    kind     TEXT NOT NULL CHECK (kind ~ '^[a-z_]{2,40}$'),
    detail   TEXT CHECK (length(detail) <= 500)
);
CREATE INDEX IF NOT EXISTS activity_at_idx ON activity (at DESC);
CREATE INDEX IF NOT EXISTS activity_user_idx ON activity (user_id, at DESC);
CREATE INDEX IF NOT EXISTS activity_kind_idx ON activity (kind, at DESC);

DO $$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'user_feature_user_fk') THEN
    ALTER TABLE user_feature ADD CONSTRAINT user_feature_user_fk
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- The people with accounts, for the admin page. The app role can't read auth.users itself; this function
-- returns only these columns. plpgsql, so it can be created where auth.users doesn't exist yet.
CREATE OR REPLACE FUNCTION admin_people()
RETURNS TABLE (id UUID, email TEXT, created_at TIMESTAMPTZ, last_sign_in_at TIMESTAMPTZ,
               confirmed BOOLEAN, provider TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  RETURN QUERY
    SELECT u.id, u.email::text, u.created_at, u.last_sign_in_at, u.email_confirmed_at IS NOT NULL,
           coalesce(u.raw_app_meta_data->>'provider', 'email')
    FROM auth.users u
    WHERE u.deleted_at IS NULL
    ORDER BY u.created_at DESC
    LIMIT 2000;
END $$;
REVOKE ALL ON FUNCTION admin_people() FROM PUBLIC;

DO $$
DECLARE t TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION wnp.admin_people() FROM anon, authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wnp_app') THEN
    GRANT EXECUTE ON FUNCTION admin_people() TO wnp_app;
    GRANT USAGE ON SEQUENCE activity_id_seq TO wnp_app;
    FOREACH t IN ARRAY ARRAY['feature_setting', 'user_feature', 'activity'] LOOP
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO wnp_app', t);
      -- Row-level security keeps Supabase's public API roles out; only the app role may use the table.
      EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
      IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'wnp' AND tablename = t) THEN
        EXECUTE format('CREATE POLICY %I ON %I FOR ALL TO wnp_app USING (true) WITH CHECK (true)', t || '_app', t);
      END IF;
    END LOOP;
  END IF;
END $$;
