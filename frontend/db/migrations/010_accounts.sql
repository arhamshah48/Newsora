SET search_path TO wnp;

-- User accounts (Supabase Auth). Saved locations and push subscriptions now belong to one account each.
-- Locations saved under the old single admin password keep user_id NULL until they are moved to an account.
ALTER TABLE office ADD COLUMN IF NOT EXISTS user_id UUID;
CREATE INDEX IF NOT EXISTS idx_office_user ON office (user_id, id);

ALTER TABLE push_subscription ADD COLUMN IF NOT EXISTS user_id UUID;
CREATE INDEX IF NOT EXISTS idx_push_subscription_user ON push_subscription (user_id);

-- Failed sign-ins, sign-ups and reset requests per IP (hashed), for throttling. Reuses the old admin table.
ALTER TABLE admin_login_attempt ADD COLUMN IF NOT EXISTS kind VARCHAR(16) NOT NULL DEFAULT 'signin';
CREATE INDEX IF NOT EXISTS idx_admin_login_attempt_kind ON admin_login_attempt (kind, ip_hash, at DESC);

DO $$
BEGIN
  -- On Supabase, deleting an account deletes its locations and subscriptions with it.
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'office_user_fk') THEN
      ALTER TABLE office ADD CONSTRAINT office_user_fk FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'push_subscription_user_fk') THEN
      ALTER TABLE push_subscription ADD CONSTRAINT push_subscription_user_fk FOREIGN KEY (user_id) REFERENCES auth.users (id) ON DELETE CASCADE;
    END IF;

    -- Lets the app delete the signed-in person's own account without holding Supabase's service key.
    -- The app passes the id from a verified session; the function deletes exactly that one user.
    EXECUTE $f$
      CREATE OR REPLACE FUNCTION wnp.delete_account(target UUID) RETURNS BOOLEAN
      LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $body$
      DECLARE n INT;
      BEGIN
        IF target IS NULL THEN RETURN FALSE; END IF;
        DELETE FROM auth.users WHERE id = target;
        GET DIAGNOSTICS n = ROW_COUNT;
        RETURN n > 0;
      END $body$
    $f$;
    REVOKE ALL ON FUNCTION wnp.delete_account(UUID) FROM PUBLIC;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      REVOKE ALL ON FUNCTION wnp.delete_account(UUID) FROM anon, authenticated;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wnp_app') THEN
      GRANT EXECUTE ON FUNCTION wnp.delete_account(UUID) TO wnp_app;
    END IF;
  END IF;
END $$;
