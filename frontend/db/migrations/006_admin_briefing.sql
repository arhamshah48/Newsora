SET search_path TO wnp;

-- Offices saved by the site administrator (signed in with ADMIN_PASSWORD). Visitors who are not
-- signed in keep their offices in their own browser instead.
CREATE TABLE office (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(80)      NOT NULL,
    address     VARCHAR(200),
    city        VARCHAR(80),                         -- place name used to find local news
    latitude    DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude   DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    radius_km   DOUBLE PRECISION NOT NULL CHECK (radius_km > 0 AND radius_km <= 500),
    created_at  TIMESTAMPTZ      NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ      NOT NULL DEFAULT now()
);

-- Failed admin sign-ins, for throttling password guessing. IPs are stored only as salted hashes.
CREATE TABLE admin_login_attempt (
    id         BIGSERIAL PRIMARY KEY,
    ip_hash    VARCHAR(64) NOT NULL,
    at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_admin_login_attempt ON admin_login_attempt (ip_hash, at DESC);
CREATE INDEX idx_admin_login_attempt_at ON admin_login_attempt (at DESC);

-- Hyper-local feeds name the place they cover, so their stories count as local news there even
-- when a headline does not repeat the town's name.
ALTER TABLE news_source ADD COLUMN locality VARCHAR(200);

INSERT INTO news_source (name, website, feed_url, source_type, country, credibility_weight, priority, category_hint, country_hint, region_hint, locality) VALUES
('insauga',             'https://www.insauga.com/',            'https://www.insauga.com/feed/',                  'RSS', 'CA', 0.7,  'NORMAL', NULL, 'CA', 'north-america', NULL),
('CityNews Toronto',    'https://toronto.citynews.ca/',        'https://toronto.citynews.ca/feed/',              'RSS', 'CA', 0.85, 'NORMAL', NULL, 'CA', 'north-america', NULL),
('CityNews Montreal',   'https://montreal.citynews.ca/',       'https://montreal.citynews.ca/feed/',             'RSS', 'CA', 0.85, 'NORMAL', NULL, 'CA', 'north-america', NULL),
('CityNews Kitchener',  'https://kitchener.citynews.ca/',      'https://kitchener.citynews.ca/feed/',            'RSS', 'CA', 0.85, 'NORMAL', NULL, 'CA', 'north-america', NULL),
('Global News',         'https://globalnews.ca/toronto/',      'https://globalnews.ca/toronto/feed/',            'RSS', 'CA', 0.85, 'NORMAL', NULL, 'CA', 'north-america', NULL),
('Global News',         'https://globalnews.ca/montreal/',     'https://globalnews.ca/montreal/feed/',           'RSS', 'CA', 0.85, 'NORMAL', NULL, 'CA', 'north-america', NULL),
('Global News',         'https://globalnews.ca/kitchener/',    'https://globalnews.ca/kitchener/feed/',          'RSS', 'CA', 0.85, 'NORMAL', NULL, 'CA', 'north-america', NULL),
('CambridgeToday',      'https://www.cambridgetoday.ca/',      'https://www.cambridgetoday.ca/rss',              'RSS', 'CA', 0.75, 'NORMAL', NULL, 'CA', 'north-america', 'Cambridge'),
('Courrier Laval',      'https://www.courrierlaval.com/',      'https://www.courrierlaval.com/feed/',            'RSS', 'CA', 0.75, 'NORMAL', NULL, 'CA', 'north-america', 'Laval'),
('Le Journal de Montréal', 'https://www.journaldemontreal.com/', 'https://www.journaldemontreal.com/rss.xml',   'RSS', 'CA', 0.75, 'NORMAL', NULL, 'CA', 'north-america', NULL)
ON CONFLICT (feed_url) DO NOTHING;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wnp_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON office, admin_login_attempt TO wnp_app;
    GRANT USAGE, SELECT, UPDATE ON SEQUENCE office_id_seq, admin_login_attempt_id_seq TO wnp_app;
  END IF;
END $$;
