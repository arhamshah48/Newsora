-- Indexes for the columns the app filters, searches and sorts by.
-- Each one matches a query in src/server; replaced indexes are dropped so writes don't pay for both.
SET search_path TO wnp;

-- Duplicate-title check at ingest: title_normalized = any(...) and published_at > ..., reading publisher.
-- Covering, so it is answered from the index alone.
CREATE INDEX IF NOT EXISTS idx_article_title_recent ON article (title_normalized, published_at DESC) INCLUDE (publisher);
DROP INDEX IF EXISTS idx_article_title_norm;

-- Work queue: where processing_state = 'NEW' order by published_at. Only the few waiting rows are indexed.
CREATE INDEX IF NOT EXISTS idx_article_new ON article (published_at) WHERE processing_state = 'NEW';
DROP INDEX IF EXISTS idx_article_state;

-- Breaking ticker: where status = 'BREAKING' order by breaking_since desc.
CREATE INDEX IF NOT EXISTS idx_cluster_breaking ON story_cluster (breaking_since DESC NULLS LAST) WHERE status = 'BREAKING';

-- Map: verified exact-location hazards ordered by event time.
CREATE INDEX IF NOT EXISTS idx_map_event_exact ON map_event (event_time DESC NULLS LAST) WHERE location_precision = 'EXACT' AND verified;
-- Rebuilding news markers deletes by cluster_id.
CREATE INDEX IF NOT EXISTS idx_map_event_cluster ON map_event (cluster_id) WHERE cluster_id IS NOT NULL;

-- Admin activity log: filtered by person or kind, newest (highest id) first.
CREATE INDEX IF NOT EXISTS activity_user_id_idx ON activity (user_id, id DESC);
CREATE INDEX IF NOT EXISTS activity_kind_id_idx ON activity (kind, id DESC);
DROP INDEX IF EXISTS activity_kind_idx;

-- Admin activity search: email ilike '%…%' or detail ilike '%…%'. Trigram indexes make substring search indexable.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE INDEX IF NOT EXISTS activity_email_trgm ON activity USING GIN (email extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS activity_detail_trgm ON activity USING GIN (detail extensions.gin_trgm_ops);

ANALYZE article;
ANALYZE story_cluster;
ANALYZE map_event;
ANALYZE activity;
