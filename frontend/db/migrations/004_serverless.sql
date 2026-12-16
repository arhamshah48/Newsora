SET search_path TO wnp;

-- Cross-invocation lock for the ingestion pipeline (serverless functions can overlap).
CREATE TABLE job_lock (
    name         VARCHAR(40) PRIMARY KEY,
    locked_until TIMESTAMPTZ NOT NULL DEFAULT 'epoch',
    holder       VARCHAR(80)
);
INSERT INTO job_lock (name) VALUES ('pipeline');

-- Last time each periodic job ran (trending, archival), so any trigger frequency works.
CREATE TABLE job_state (
    name        VARCHAR(40) PRIMARY KEY,
    last_run_at TIMESTAMPTZ NOT NULL DEFAULT 'epoch'
);
INSERT INTO job_state (name) VALUES ('trending'), ('archival');

CREATE INDEX IF NOT EXISTS idx_article_publisher_title ON article (publisher, title_normalized);
CREATE INDEX IF NOT EXISTS idx_source_active ON news_source (active, priority);
