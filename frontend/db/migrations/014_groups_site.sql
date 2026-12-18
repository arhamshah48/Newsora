-- Admin, part two: groups of people with their own switches, and site-wide look and announcement settings.
-- A person's own setting beats their group's, which beats the site-wide switch.
SET search_path TO wnp;

CREATE TABLE IF NOT EXISTS user_group (
    id          SERIAL PRIMARY KEY,
    name        TEXT NOT NULL UNIQUE CHECK (length(name) BETWEEN 1 AND 40),
    color       TEXT NOT NULL DEFAULT '#2563EB' CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS group_feature (
    group_id    INT NOT NULL REFERENCES user_group(id) ON DELETE CASCADE,
    key         TEXT NOT NULL CHECK (key ~ '^[a-z_]{2,32}$'),
    enabled     BOOLEAN NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by  TEXT,
    PRIMARY KEY (group_id, key)
);

-- One group per person (or none).
CREATE TABLE IF NOT EXISTS group_member (
    user_id     UUID PRIMARY KEY,
    group_id    INT NOT NULL REFERENCES user_group(id) ON DELETE CASCADE,
    added_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_member_group_idx ON group_member (group_id);

-- 'look' (default theme, highlight colour, menu) and 'banner' (the announcement), as validated JSON.
CREATE TABLE IF NOT EXISTS site_config (
    key         TEXT PRIMARY KEY CHECK (key IN ('look', 'banner')),
    value       JSONB NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by  TEXT
);

DO $$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'group_member_user_fk') THEN
    ALTER TABLE group_member ADD CONSTRAINT group_member_user_fk
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
DECLARE t TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wnp_app') THEN
    GRANT USAGE ON SEQUENCE user_group_id_seq TO wnp_app;
    FOREACH t IN ARRAY ARRAY['user_group', 'group_feature', 'group_member', 'site_config'] LOOP
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO wnp_app', t);
      -- Row-level security keeps Supabase's public API roles out; only the app role may use the table.
      EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
      IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'wnp' AND tablename = t) THEN
        EXECUTE format('CREATE POLICY %I ON %I FOR ALL TO wnp_app USING (true) WITH CHECK (true)', t || '_app', t);
      END IF;
    END LOOP;
  END IF;
END $$;
