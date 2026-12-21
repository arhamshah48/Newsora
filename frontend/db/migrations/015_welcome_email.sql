-- Who has been sent the welcome email, so each account gets it once.
SET search_path TO wnp;

CREATE TABLE IF NOT EXISTS welcome_email (
    user_id  UUID PRIMARY KEY,
    sent_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'welcome_email_user_fk') THEN
    ALTER TABLE welcome_email ADD CONSTRAINT welcome_email_user_fk
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wnp_app') THEN
    GRANT SELECT, INSERT, DELETE ON welcome_email TO wnp_app;
    ALTER TABLE welcome_email ENABLE ROW LEVEL SECURITY;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'wnp' AND tablename = 'welcome_email') THEN
      CREATE POLICY welcome_email_app ON welcome_email FOR ALL TO wnp_app USING (true) WITH CHECK (true);
    END IF;
  END IF;
END $$;
