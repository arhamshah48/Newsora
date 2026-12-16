SET search_path TO wnp;

-- Located incidents from official open-data feeds (police calls, weather warnings, road events).
-- Each feed is a snapshot of what is active now: rows missing from the latest snapshot are marked inactive.
CREATE TABLE incident (
    id           BIGSERIAL PRIMARY KEY,
    source_id    BIGINT        NOT NULL REFERENCES news_source(id) ON DELETE CASCADE,
    external_key VARCHAR(300)  NOT NULL UNIQUE,
    kind         VARCHAR(20)   NOT NULL,           -- POLICE | WEATHER | ROAD
    subtype      VARCHAR(120),
    title        VARCHAR(400)  NOT NULL,
    description  VARCHAR(2000),
    severity     SMALLINT      NOT NULL DEFAULT 1, -- 1 info, 2 minor, 3 moderate, 4 severe
    latitude     DOUBLE PRECISION NOT NULL,
    longitude    DOUBLE PRECISION NOT NULL,
    geometry     JSONB,                            -- GeoJSON area or line, when the feed provides one
    min_lat      DOUBLE PRECISION, min_lon DOUBLE PRECISION,
    max_lat      DOUBLE PRECISION, max_lon DOUBLE PRECISION,
    area         VARCHAR(200),
    province     VARCHAR(2),
    url          VARCHAR(2000),
    publisher    VARCHAR(120)  NOT NULL,
    starts_at    TIMESTAMPTZ,
    ends_at      TIMESTAMPTZ,
    updated_at   TIMESTAMPTZ,
    first_seen   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    last_seen    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    active       BOOLEAN       NOT NULL DEFAULT TRUE
);
CREATE INDEX idx_incident_active ON incident (active, last_seen DESC);
CREATE INDEX idx_incident_source ON incident (source_id, active);

INSERT INTO news_source (name, website, feed_url, source_type, country, credibility_weight, priority, category_hint, country_hint) VALUES
('Toronto Police Service', 'https://www.tps.ca/',
 'https://services.arcgis.com/S9th0jAJ7bqgIRjw/ArcGIS/rest/services/C4S_Public_NoGO/FeatureServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=json&resultRecordCount=500',
 'TPS_C4S', 'CA', 0.9, 'HIGH', NULL, 'CA'),
('Environment Canada', 'https://weather.gc.ca/',
 'https://api.weather.gc.ca/collections/weather-alerts/items?f=json&limit=1000',
 'ECCC_ALERTS', 'CA', 0.97, 'HIGH', 'environment', 'CA'),
('DriveBC', 'https://www.drivebc.ca/',
 'https://api.open511.gov.bc.ca/events?format=json&status=ACTIVE&limit=500',
 'OPEN511', 'CA', 0.95, 'HIGH', NULL, 'CA'),
('City of Toronto', 'https://www.toronto.ca/',
 'https://secure.toronto.ca/opendata/cart/road_restrictions/v3?format=json',
 'TORONTO_ROADS', 'CA', 0.95, 'NORMAL', NULL, 'CA')
ON CONFLICT (feed_url) DO NOTHING;

-- The serverless app connects as wnp_app (see README); grant it the new table where that role exists.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wnp_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON incident TO wnp_app;
    GRANT USAGE, SELECT, UPDATE ON SEQUENCE incident_id_seq TO wnp_app;
  END IF;
END $$;
