-- Keeps the parts of a story's score that only change when its reports change, so re-ranking runs inside
-- the database instead of downloading every recent story and article on each pass.
-- score_base IS NULL means "work it out again on the next pass".
SET search_path TO wnp;

ALTER TABLE story_cluster ADD COLUMN IF NOT EXISTS score_base DOUBLE PRECISION;
ALTER TABLE story_cluster ADD COLUMN IF NOT EXISTS severity DOUBLE PRECISION;

-- Finding the stories to work out again: where score_base is null and last_updated_at > ...
CREATE INDEX IF NOT EXISTS idx_cluster_unscored ON story_cluster (last_updated_at) WHERE score_base IS NULL;
