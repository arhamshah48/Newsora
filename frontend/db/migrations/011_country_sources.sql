SET search_path TO wnp;

-- Preferred countries per account, and sources rated by audience reach and trust.
--
-- Reach and trust come from the Reuters Institute Digital News Report 2025 (country pages):
--   reach = % of online news users who used the brand's website or app in the last week
--           (offline TV/print reach where the brand has no online figure)
--   trust = % of respondents who trust the brand's news, among those who have heard of it
-- Standing is the brand's place within its own country (reach and trust each divided by that
-- country's best figure), so a country where trust runs high overall is not favoured over others.

ALTER TABLE news_source ADD COLUMN IF NOT EXISTS reach SMALLINT;
ALTER TABLE news_source ADD COLUMN IF NOT EXISTS trust SMALLINT;
ALTER TABLE news_source ADD COLUMN IF NOT EXISTS standing REAL;

CREATE TABLE IF NOT EXISTS user_profile (
    user_id     UUID PRIMARY KEY,
    countries   TEXT[] NOT NULL DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT user_profile_countries_max CHECK (cardinality(countries) <= 12)
);

DO $$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'user_profile_user_fk') THEN
    ALTER TABLE user_profile ADD CONSTRAINT user_profile_user_fk
      FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- New national sources. Every one is a publisher's own RSS feed, offered for syndication of
-- headlines and links. Feeds that fail in production are switched off after checking.
INSERT INTO news_source (name, website, feed_url, source_type, country, credibility_weight, priority, category_hint, country_hint, region_hint) VALUES
-- Canada
('CTV News',             'https://www.ctvnews.ca/',          'https://www.ctvnews.ca/rss/ctvnews-ca-top-stories-public-rss-1.822009', 'RSS', 'CA', 0.85, 'HIGH',   NULL, 'CA', NULL),
('The Globe and Mail',   'https://www.theglobeandmail.com/', 'https://www.theglobeandmail.com/arc/outboundfeeds/rss/category/canada/', 'RSS', 'CA', 0.85, 'NORMAL', NULL, 'CA', NULL),
('The Globe and Mail',   'https://www.theglobeandmail.com/', 'https://www.theglobeandmail.com/arc/outboundfeeds/rss/category/business/', 'RSS', 'CA', 0.85, 'NORMAL', 'business', 'CA', NULL),
('Radio-Canada',         'https://ici.radio-canada.ca/',     'https://ici.radio-canada.ca/rss/4159', 'RSS', 'CA', 0.85, 'NORMAL', NULL, 'CA', NULL),
('La Presse',            'https://www.lapresse.ca/',         'https://www.lapresse.ca/actualites/rss', 'RSS', 'CA', 0.85, 'NORMAL', NULL, 'CA', NULL),
('National Post',        'https://nationalpost.com/',        'https://nationalpost.com/feed/', 'RSS', 'CA', 0.80, 'NORMAL', NULL, 'CA', NULL),
('CP24',                 'https://www.cp24.com/',            'https://www.cp24.com/rss/cp24-news-rss-1.1981608', 'RSS', 'CA', 0.80, 'NORMAL', NULL, 'CA', NULL),
-- United States
('Fox News',             'https://www.foxnews.com/',         'https://moxie.foxnews.com/google-publisher/latest.xml', 'RSS', 'US', 0.80, 'HIGH',   NULL, NULL, NULL),
('CNN',                  'https://www.cnn.com/',             'http://rss.cnn.com/rss/cnn_topstories.rss', 'RSS', 'US', 0.80, 'HIGH',   NULL, NULL, NULL),
('ABC News',             'https://abcnews.go.com/',          'https://abcnews.go.com/abcnews/topstories', 'RSS', 'US', 0.80, 'NORMAL', NULL, NULL, NULL),
('CBS News',             'https://www.cbsnews.com/',         'https://www.cbsnews.com/latest/rss/main', 'RSS', 'US', 0.80, 'NORMAL', NULL, NULL, NULL),
('NBC News',             'https://www.nbcnews.com/',         'https://feeds.nbcnews.com/nbcnews/public/news', 'RSS', 'US', 0.80, 'NORMAL', NULL, NULL, NULL),
('The Washington Post',  'https://www.washingtonpost.com/',  'https://feeds.washingtonpost.com/rss/national', 'RSS', 'US', 0.80, 'NORMAL', NULL, 'US', NULL),
('The Wall Street Journal', 'https://www.wsj.com/',          'https://feeds.a.dj.com/rss/RSSWorldNews.xml', 'RSS', 'US', 0.80, 'NORMAL', 'world', NULL, NULL),
-- United Kingdom
('Sky News',             'https://news.sky.com/',            'https://feeds.skynews.com/feeds/rss/home.xml', 'RSS', 'GB', 0.85, 'HIGH',   NULL, NULL, NULL),
('Sky News',             'https://news.sky.com/',            'https://feeds.skynews.com/feeds/rss/uk.xml', 'RSS', 'GB', 0.85, 'NORMAL', NULL, 'GB', NULL),
('Financial Times',      'https://www.ft.com/',              'https://www.ft.com/rss/home', 'RSS', 'GB', 0.85, 'NORMAL', 'business', NULL, NULL),
('Channel 4 News',       'https://www.channel4.com/news',    'https://www.channel4.com/news/feed', 'RSS', 'GB', 0.85, 'NORMAL', NULL, 'GB', NULL),
('The Independent',      'https://www.independent.co.uk/',   'https://www.independent.co.uk/news/uk/rss', 'RSS', 'GB', 0.80, 'NORMAL', NULL, 'GB', NULL),
('The Telegraph',        'https://www.telegraph.co.uk/',     'https://www.telegraph.co.uk/rss.xml', 'RSS', 'GB', 0.80, 'NORMAL', NULL, NULL, NULL),
-- Ireland
('RTÉ News',             'https://www.rte.ie/news/',         'https://www.rte.ie/feeds/rss/?index=/news/', 'RSS', 'IE', 0.85, 'HIGH',   NULL, 'IE', NULL),
('TheJournal.ie',        'https://www.thejournal.ie/',       'https://www.thejournal.ie/feed/', 'RSS', 'IE', 0.80, 'NORMAL', NULL, 'IE', NULL),
('BreakingNews.ie',      'https://www.breakingnews.ie/',     'https://feeds.breakingnews.ie/bntopstories', 'RSS', 'IE', 0.80, 'NORMAL', NULL, 'IE', NULL),
('Irish Independent',    'https://www.independent.ie/',      'https://www.independent.ie/rss/', 'RSS', 'IE', 0.80, 'NORMAL', NULL, 'IE', NULL),
('The Irish Times',      'https://www.irishtimes.com/',      'https://www.irishtimes.com/arc/outboundfeeds/feed-irish-news/?outputType=xml', 'RSS', 'IE', 0.85, 'NORMAL', NULL, 'IE', NULL),
('Irish Examiner',       'https://www.irishexaminer.com/',   'https://www.irishexaminer.com/feed/35-top_news.xml', 'RSS', 'IE', 0.80, 'NORMAL', NULL, 'IE', NULL),
-- India
('NDTV',                 'https://www.ndtv.com/',            'https://feeds.feedburner.com/ndtvnews-top-stories', 'RSS', 'IN', 0.80, 'HIGH',   NULL, 'IN', NULL),
('The Times of India',   'https://timesofindia.indiatimes.com/', 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', 'RSS', 'IN', 0.80, 'HIGH', NULL, 'IN', NULL),
('India Today',          'https://www.indiatoday.in/',       'https://www.indiatoday.in/rss/home', 'RSS', 'IN', 0.80, 'NORMAL', NULL, 'IN', NULL),
('The Economic Times',   'https://economictimes.indiatimes.com/', 'https://economictimes.indiatimes.com/rssfeedstopstories.cms', 'RSS', 'IN', 0.80, 'NORMAL', 'business', 'IN', NULL),
-- Australia
('news.com.au',          'https://www.news.com.au/',         'https://www.news.com.au/content-feeds/latest-news-national/', 'RSS', 'AU', 0.75, 'NORMAL', NULL, 'AU', NULL),
('SBS News',             'https://www.sbs.com.au/news',      'https://www.sbs.com.au/news/feed', 'RSS', 'AU', 0.85, 'NORMAL', NULL, 'AU', NULL),
('Guardian Australia',   'https://www.theguardian.com/au',   'https://www.theguardian.com/australia-news/rss', 'RSS', 'AU', 0.80, 'NORMAL', NULL, 'AU', NULL),
('9News',                'https://www.9news.com.au/',        'https://www.9news.com.au/rss', 'RSS', 'AU', 0.80, 'NORMAL', NULL, 'AU', NULL),
('The Sydney Morning Herald', 'https://www.smh.com.au/',     'https://www.smh.com.au/rss/feed.xml', 'RSS', 'AU', 0.80, 'NORMAL', NULL, 'AU', NULL),
-- Singapore
('CNA',                  'https://www.channelnewsasia.com/', 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml', 'RSS', 'SG', 0.85, 'HIGH', NULL, NULL, NULL),
('The Straits Times',    'https://www.straitstimes.com/',    'https://www.straitstimes.com/news/singapore/rss.xml', 'RSS', 'SG', 0.85, 'NORMAL', NULL, 'SG', NULL),
('Mothership',           'https://mothership.sg/',           'https://mothership.sg/feed/', 'RSS', 'SG', 0.75, 'NORMAL', NULL, 'SG', NULL),
-- South Africa
('News24',               'https://www.news24.com/',          'https://feeds.news24.com/articles/news24/TopStories/rss', 'RSS', 'ZA', 0.85, 'HIGH', NULL, 'ZA', NULL),
('SABC News',            'https://www.sabcnews.com/',        'https://www.sabcnews.com/sabcnews/feed/', 'RSS', 'ZA', 0.80, 'NORMAL', NULL, 'ZA', NULL),
('The Citizen',          'https://www.citizen.co.za/',       'https://www.citizen.co.za/feed/', 'RSS', 'ZA', 0.80, 'NORMAL', NULL, 'ZA', NULL),
('Daily Maverick',       'https://www.dailymaverick.co.za/', 'https://www.dailymaverick.co.za/dmrss/', 'RSS', 'ZA', 0.80, 'NORMAL', NULL, 'ZA', NULL),
('Mail & Guardian',      'https://mg.co.za/',                'https://mg.co.za/feed/', 'RSS', 'ZA', 0.80, 'NORMAL', NULL, 'ZA', NULL),
('TimesLIVE',            'https://www.timeslive.co.za/',     'https://www.timeslive.co.za/rss/', 'RSS', 'ZA', 0.80, 'NORMAL', NULL, 'ZA', NULL),
-- Nigeria
('Punch',                'https://punchng.com/',             'https://punchng.com/feed/', 'RSS', 'NG', 0.80, 'HIGH', NULL, 'NG', NULL),
('Vanguard',             'https://www.vanguardngr.com/',      'https://www.vanguardngr.com/feed/', 'RSS', 'NG', 0.80, 'NORMAL', NULL, 'NG', NULL),
('Channels Television',  'https://www.channelstv.com/',      'https://www.channelstv.com/feed/', 'RSS', 'NG', 0.80, 'NORMAL', NULL, 'NG', NULL),
('The Guardian Nigeria', 'https://guardian.ng/',             'https://guardian.ng/feed/', 'RSS', 'NG', 0.80, 'NORMAL', NULL, 'NG', NULL),
('Premium Times',        'https://www.premiumtimesng.com/',  'https://www.premiumtimesng.com/feed', 'RSS', 'NG', 0.80, 'NORMAL', NULL, 'NG', NULL),
('Daily Trust',          'https://dailytrust.com/',          'https://dailytrust.com/feed/', 'RSS', 'NG', 0.75, 'NORMAL', NULL, 'NG', NULL),
-- Kenya
('Kenyans.co.ke',        'https://www.kenyans.co.ke/',       'https://www.kenyans.co.ke/feeds/news', 'RSS', 'KE', 0.75, 'NORMAL', NULL, 'KE', NULL),
('The Standard',         'https://www.standardmedia.co.ke/', 'https://www.standardmedia.co.ke/rss/headlines.php', 'RSS', 'KE', 0.80, 'HIGH', NULL, 'KE', NULL),
('Tuko',                 'https://www.tuko.co.ke/',          'https://www.tuko.co.ke/rss/all.rss', 'RSS', 'KE', 0.70, 'NORMAL', NULL, 'KE', NULL),
('The Star Kenya',       'https://www.the-star.co.ke/',      'https://www.the-star.co.ke/rss', 'RSS', 'KE', 0.75, 'NORMAL', NULL, 'KE', NULL),
-- Philippines
('GMA News',             'https://www.gmanetwork.com/news/', 'https://data.gmanetwork.com/gno/rss/news/feed.xml', 'RSS', 'PH', 0.80, 'HIGH', NULL, 'PH', NULL),
('Philippine Daily Inquirer', 'https://www.inquirer.net/',   'https://www.inquirer.net/fullfeed', 'RSS', 'PH', 0.80, 'NORMAL', NULL, 'PH', NULL),
('Rappler',              'https://www.rappler.com/',         'https://www.rappler.com/feed/', 'RSS', 'PH', 0.75, 'NORMAL', NULL, 'PH', NULL),
('The Philippine Star',  'https://www.philstar.com/',        'https://www.philstar.com/rss/headlines', 'RSS', 'PH', 0.80, 'NORMAL', NULL, 'PH', NULL)
ON CONFLICT (feed_url) DO NOTHING;

-- Digital News Report 2025 figures, by brand name.
UPDATE news_source s SET reach = v.reach, trust = v.trust
FROM (VALUES
  ('CBC News', 'CA', 23, 62), ('CTV News', 'CA', 19, 63), ('Global News', 'CA', 14, 61),
  ('The Globe and Mail', 'CA', 10, 56), ('CP24', 'CA', 9, 51), ('CityNews Toronto', 'CA', 8, 57),
  ('CityNews Montreal', 'CA', 8, 57), ('CityNews Kitchener', 'CA', 8, 57), ('National Post', 'CA', NULL, 51),
  ('Radio-Canada', 'CA', 24, 71), ('La Presse', 'CA', 26, 67), ('Le Journal de Montréal', 'CA', 21, 59),
  ('Fox News', 'US', 22, 43), ('CNN', 'US', 23, 46), ('The New York Times', 'US', 16, 47),
  ('ABC News', 'US', 10, 47), ('CBS News', 'US', 10, 48), ('NBC News', 'US', 10, 44),
  ('The Washington Post', 'US', 10, 42), ('The Wall Street Journal', 'US', 10, 46), ('NPR', 'US', 7, 42),
  ('BBC News', 'GB', 41, 60), ('BBC Sport', 'GB', 41, 60), ('The Guardian', 'GB', 15, 51), ('Sky News', 'GB', 11, 51),
  ('Financial Times', 'GB', NULL, 57), ('Channel 4 News', 'GB', 8, 56), ('The Independent', 'GB', NULL, 46),
  ('The Telegraph', 'GB', 6, 42),
  ('RTÉ News', 'IE', 36, 72), ('TheJournal.ie', 'IE', 26, 60), ('BreakingNews.ie', 'IE', 22, 59),
  ('Irish Independent', 'IE', 22, 68), ('The Irish Times', 'IE', 16, 70), ('Irish Examiner', 'IE', 10, 65),
  ('NDTV', 'IN', 28, 62), ('The Times of India', 'IN', 21, 69), ('India Today', 'IN', 19, 64),
  ('Hindustan Times', 'IN', 19, 69), ('The Hindu', 'IN', 15, 66), ('The Indian Express', 'IN', 13, 66),
  ('The Economic Times', 'IN', 11, 64),
  ('news.com.au', 'AU', 21, 47), ('ABC News (Australia)', 'AU', 20, 60), ('9News', 'AU', 15, 55),
  ('Guardian Australia', 'AU', 11, 48), ('The Sydney Morning Herald', 'AU', 9, 47), ('SBS News', 'AU', 7, 59),
  ('CNA', 'SG', 47, 74), ('Mothership', 'SG', 46, 54), ('The Straits Times', 'SG', 41, 75),
  ('News24', 'ZA', 58, 81), ('SABC News', 'ZA', 40, 75), ('The Citizen', 'ZA', 13, 68),
  ('Daily Maverick', 'ZA', 12, 63), ('Mail & Guardian', 'ZA', 10, 67), ('TimesLIVE', 'ZA', 10, 67),
  ('Punch', 'NG', 42, 87), ('Vanguard', 'NG', 41, 85), ('Channels Television', 'NG', 32, 89),
  ('The Guardian Nigeria', 'NG', 37, 84), ('Premium Times', 'NG', NULL, 80), ('Daily Trust', 'NG', 36, NULL),
  ('Kenyans.co.ke', 'KE', 35, NULL), ('The Standard', 'KE', 33, 88), ('Tuko', 'KE', 61, NULL), ('The Star Kenya', 'KE', 21, 80),
  ('GMA News', 'PH', 52, 67), ('Philippine Daily Inquirer', 'PH', 29, 63), ('Rappler', 'PH', 23, 43),
  ('The Philippine Star', 'PH', 20, 61)
) AS v(name, country, reach, trust)
WHERE s.name = v.name AND s.country = v.country;

-- Standing within the country: half reach, half trust, each against the country's best.
-- A missing figure counts as a cautious low-middle value rather than zero.
WITH best AS (
  SELECT country, max(reach)::real AS r, max(trust)::real AS t
  FROM news_source WHERE reach IS NOT NULL OR trust IS NOT NULL GROUP BY country
)
UPDATE news_source s
SET standing = round((0.5 * coalesce(s.reach / nullif(b.r, 0), 0.3) + 0.5 * coalesce(s.trust / nullif(b.t, 0), 0.6))::numeric, 3),
    credibility_weight = round((0.6 + 0.35 * (0.5 * coalesce(s.reach / nullif(b.r, 0), 0.3)
                                            + 0.5 * coalesce(s.trust / nullif(b.t, 0), 0.6)))::numeric, 2)
FROM best b
WHERE b.country = s.country AND (s.reach IS NOT NULL OR s.trust IS NOT NULL);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'wnp_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON user_profile TO wnp_app;
    -- Row-level security keeps Supabase's public API roles out; only the app role may use the table.
    ALTER TABLE user_profile ENABLE ROW LEVEL SECURITY;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'wnp' AND tablename = 'user_profile') THEN
      CREATE POLICY user_profile_app ON user_profile FOR ALL TO wnp_app USING (true) WITH CHECK (true);
    END IF;
  END IF;
END $$;
