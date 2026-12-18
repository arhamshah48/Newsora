SET search_path TO wnp;

-- Browser push subscriptions for location alerts (signed-in account only). The endpoint and keys come from the
-- browser's push service; they hold no personal data but let the server send that browser notifications.
CREATE TABLE IF NOT EXISTS push_subscription (
    id            BIGSERIAL PRIMARY KEY,
    endpoint      TEXT        NOT NULL UNIQUE CHECK (length(endpoint) <= 1000),
    p256dh        TEXT        NOT NULL CHECK (length(p256dh) <= 200),
    auth          TEXT        NOT NULL CHECK (length(auth) <= 100),
    min_severity  SMALLINT    NOT NULL DEFAULT 3 CHECK (min_severity BETWEEN 1 AND 4),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_sent_at  TIMESTAMPTZ,
    failures      INT         NOT NULL DEFAULT 0
);

-- Alerts are sent for incidents first seen after this marker; it starts now so nothing old is sent.
INSERT INTO job_state (name, last_run_at) VALUES ('push_alerts', now()) ON CONFLICT (name) DO NOTHING;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wnp_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON push_subscription TO wnp_app;
    GRANT USAGE, SELECT, UPDATE ON SEQUENCE push_subscription_id_seq TO wnp_app;
    -- Row-level security keeps Supabase's public API roles out; only the app role may use the table.
    ALTER TABLE push_subscription ENABLE ROW LEVEL SECURITY;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'wnp' AND tablename = 'push_subscription') THEN
      CREATE POLICY push_subscription_app ON push_subscription FOR ALL TO wnp_app USING (true) WITH CHECK (true);
    END IF;
  END IF;
END $$;
