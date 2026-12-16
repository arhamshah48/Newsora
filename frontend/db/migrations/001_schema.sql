-- Tables live in a private schema (not exposed by the Supabase Data API).
CREATE SCHEMA IF NOT EXISTS wnp;
REVOKE ALL ON SCHEMA wnp FROM PUBLIC;
SET search_path TO wnp;
-- WhatsNewPeeps core schema

CREATE TABLE news_source (
    id                   BIGSERIAL PRIMARY KEY,
    name                 VARCHAR(120)  NOT NULL,           -- publisher name (e.g. "BBC News")
    website              VARCHAR(500)  NOT NULL,
    feed_url             VARCHAR(1000) NOT NULL UNIQUE,
    source_type          VARCHAR(20)   NOT NULL,           -- RSS | GDELT | NEWSAPI | USGS | GDACS
    country              VARCHAR(2),                        -- ISO-3166 alpha-2 of the publisher
    credibility_weight   DOUBLE PRECISION NOT NULL DEFAULT 0.8 CHECK (credibility_weight BETWEEN 0 AND 1),
    active               BOOLEAN       NOT NULL DEFAULT TRUE,
    priority             VARCHAR(10)   NOT NULL DEFAULT 'NORMAL', -- HIGH | NORMAL
    category_hint        VARCHAR(40),                       -- default category slug for this feed
    country_hint         VARCHAR(2),                        -- default coverage country for this feed
    region_hint          VARCHAR(40),                       -- default coverage region slug for this feed
    -- health / reliability bookkeeping
    last_attempt_at      TIMESTAMPTZ,
    last_success_at      TIMESTAMPTZ,
    last_error           VARCHAR(1000),
    consecutive_failures INT           NOT NULL DEFAULT 0,
    backoff_until        TIMESTAMPTZ,
    last_item_count      INT           NOT NULL DEFAULT 0,
    etag                 VARCHAR(300),
    last_modified        VARCHAR(100),
    created_at           TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE TABLE category (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(80)  NOT NULL,
    slug        VARCHAR(40)  NOT NULL UNIQUE,
    description VARCHAR(500) NOT NULL,
    sort_order  INT          NOT NULL DEFAULT 0
);

CREATE TABLE story_cluster (
    id                 BIGSERIAL PRIMARY KEY,
    primary_headline   VARCHAR(600) NOT NULL,
    summary            TEXT,
    summary_type       VARCHAR(20),                 -- AI | EXCERPT
    first_published_at TIMESTAMPTZ  NOT NULL,
    last_updated_at    TIMESTAMPTZ  NOT NULL,
    importance_score   DOUBLE PRECISION NOT NULL DEFAULT 0,
    publisher_count    INT          NOT NULL DEFAULT 1,
    article_count      INT          NOT NULL DEFAULT 1,
    primary_category   VARCHAR(40),
    country            VARCHAR(2),
    region             VARCHAR(40),
    status             VARCHAR(20)  NOT NULL DEFAULT 'NORMAL', -- NORMAL | DEVELOPING | BREAKING
    breaking_since     TIMESTAMPTZ,
    keywords           TEXT,
    summary_article_count INT       NOT NULL DEFAULT 0,    -- article_count when summary was last generated
    summary_generated_at TIMESTAMPTZ,
    developing_hint    BOOLEAN      NOT NULL DEFAULT FALSE -- AI judged the situation as still unfolding
);
CREATE INDEX idx_cluster_updated    ON story_cluster (last_updated_at DESC);
CREATE INDEX idx_cluster_importance ON story_cluster (importance_score DESC);
CREATE INDEX idx_cluster_status     ON story_cluster (status);

CREATE TABLE article (
    id                 BIGSERIAL PRIMARY KEY,
    external_id        VARCHAR(1000) NOT NULL,
    title              VARCHAR(600)  NOT NULL,
    title_normalized   VARCHAR(600)  NOT NULL,
    description        TEXT,
    summary            TEXT,
    summary_type       VARCHAR(20),                 -- AI | EXCERPT
    original_url       VARCHAR(2000) NOT NULL,
    url_hash           VARCHAR(64)   NOT NULL UNIQUE,
    image_url          VARCHAR(2000),
    source_id          BIGINT        NOT NULL REFERENCES news_source(id) ON DELETE CASCADE,
    publisher          VARCHAR(120)  NOT NULL,              -- display publisher (may differ from source, e.g. via GDELT)
    published_at       TIMESTAMPTZ   NOT NULL,
    fetched_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    region             VARCHAR(40),
    country            VARCHAR(2),
    countries          VARCHAR(200),                -- comma separated ISO codes mentioned
    latitude           DOUBLE PRECISION,
    longitude          DOUBLE PRECISION,
    importance_score   DOUBLE PRECISION NOT NULL DEFAULT 0,
    story_cluster_id   BIGINT REFERENCES story_cluster(id) ON DELETE SET NULL,
    primary_category   VARCHAR(40),
    keywords           TEXT,
    organizations      TEXT,
    people             TEXT,
    ai_processed       BOOLEAN       NOT NULL DEFAULT FALSE,
    processing_state   VARCHAR(20)   NOT NULL DEFAULT 'NEW',  -- NEW | PROCESSED | FAILED
    archived           BOOLEAN       NOT NULL DEFAULT FALSE,
    search_tsv tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(keywords, '') || ' ' || coalesce(organizations, '') || ' ' || coalesce(people, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(description, '')), 'C')
    ) STORED,
    CONSTRAINT uq_article_source_external UNIQUE (source_id, external_id)
);
CREATE INDEX idx_article_published   ON article (published_at DESC);
CREATE INDEX idx_article_cluster     ON article (story_cluster_id);
CREATE INDEX idx_article_country     ON article (country, published_at DESC);
CREATE INDEX idx_article_state       ON article (processing_state);
CREATE INDEX idx_article_title_norm  ON article (title_normalized);
CREATE INDEX idx_article_search      ON article USING GIN (search_tsv);

CREATE TABLE article_category (
    article_id  BIGINT NOT NULL REFERENCES article(id) ON DELETE CASCADE,
    category_id BIGINT NOT NULL REFERENCES category(id) ON DELETE CASCADE,
    PRIMARY KEY (article_id, category_id)
);
CREATE INDEX idx_article_category_cat ON article_category (category_id, article_id);

CREATE TABLE trending_topic (
    id             BIGSERIAL PRIMARY KEY,
    topic          VARCHAR(200) NOT NULL,
    category       VARCHAR(40),
    score          DOUBLE PRECISION NOT NULL,
    article_count  INT NOT NULL DEFAULT 0,
    publisher_count INT NOT NULL DEFAULT 0,
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_trending_score ON trending_topic (score DESC);

CREATE TABLE map_event (
    id          BIGSERIAL PRIMARY KEY,
    external_key VARCHAR(300) NOT NULL UNIQUE,     -- dedupe key (e.g. usgs:<id>, cluster:<id>)
    title       VARCHAR(600) NOT NULL,
    event_type  VARCHAR(30)  NOT NULL,            -- MAJOR | BREAKING | DISASTER | WEATHER | ECONOMIC | CYBER
    country     VARCHAR(2),
    latitude    DOUBLE PRECISION NOT NULL,
    longitude   DOUBLE PRECISION NOT NULL,
    location_precision VARCHAR(10) NOT NULL,      -- EXACT | COUNTRY
    article_id  BIGINT REFERENCES article(id) ON DELETE CASCADE,
    cluster_id  BIGINT REFERENCES story_cluster(id) ON DELETE CASCADE,
    source_url  VARCHAR(2000),
    severity    VARCHAR(20),
    verified    BOOLEAN      NOT NULL DEFAULT FALSE,
    event_time  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_map_event_type ON map_event (event_type, created_at DESC);

CREATE TABLE ingestion_run (
    id            BIGSERIAL PRIMARY KEY,
    job           VARCHAR(40)  NOT NULL,
    started_at    TIMESTAMPTZ  NOT NULL,
    finished_at   TIMESTAMPTZ,
    sources_ok    INT NOT NULL DEFAULT 0,
    sources_failed INT NOT NULL DEFAULT 0,
    new_articles  INT NOT NULL DEFAULT 0,
    success       BOOLEAN NOT NULL DEFAULT FALSE,
    message       VARCHAR(1000)
);
CREATE INDEX idx_ingestion_run_finished ON ingestion_run (job, finished_at DESC);
