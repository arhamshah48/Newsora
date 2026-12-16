SET search_path TO wnp;
-- Default source catalogue. Only publisher-provided syndication feeds and open data APIs are used;
-- we store headline, short description, link and image URL - never full article text.
-- Operators must review each provider's terms before production use. Sources can be toggled
-- through the admin API (see docs) or by updating the "active" column.
INSERT INTO news_source (name, website, feed_url, source_type, country, credibility_weight, priority, category_hint, country_hint, region_hint) VALUES
-- BBC
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/rss.xml', 'RSS', 'GB', 0.92, 'HIGH', NULL, NULL, NULL),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/world/rss.xml', 'RSS', 'GB', 0.92, 'HIGH', 'world', NULL, NULL),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/business/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'business', NULL, NULL),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/technology/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'technology', NULL, NULL),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'science', NULL, NULL),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/health/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'health', NULL, NULL),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'entertainment', NULL, NULL),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/education/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'education', 'GB', NULL),
('BBC Sport', 'https://www.bbc.com/sport', 'https://feeds.bbci.co.uk/sport/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'sports', NULL, NULL),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'world', NULL, 'middle-east'),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/world/asia/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'world', NULL, 'asia-pacific'),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/world/africa/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'world', NULL, 'africa'),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/world/latin_america/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'world', NULL, 'latin-america'),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/world/europe/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'world', NULL, 'europe'),
('BBC News', 'https://www.bbc.com/news', 'https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml', 'RSS', 'GB', 0.92, 'NORMAL', 'world', NULL, NULL),
-- The Guardian
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/world/rss', 'RSS', 'GB', 0.88, 'HIGH', 'world', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/business/rss', 'RSS', 'GB', 0.88, 'NORMAL', 'business', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/technology/rss', 'RSS', 'GB', 0.88, 'NORMAL', 'technology', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/technology/artificialintelligenceai/rss', 'RSS', 'GB', 0.88, 'NORMAL', 'ai', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/science/rss', 'RSS', 'GB', 0.88, 'NORMAL', 'science', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/environment/rss', 'RSS', 'GB', 0.88, 'NORMAL', 'environment', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/travel/rss', 'RSS', 'GB', 0.88, 'NORMAL', 'travel', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/lifeandstyle/rss', 'RSS', 'GB', 0.88, 'NORMAL', 'lifestyle', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/education/rss', 'RSS', 'GB', 0.88, 'NORMAL', 'education', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/sport/rss', 'RSS', 'GB', 0.88, 'NORMAL', 'sports', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/culture/rss', 'RSS', 'GB', 0.88, 'NORMAL', 'entertainment', NULL, NULL),
('The Guardian', 'https://www.theguardian.com', 'https://www.theguardian.com/us-news/rss', 'RSS', 'GB', 0.88, 'NORMAL', NULL, 'US', NULL),
-- Al Jazeera
('Al Jazeera', 'https://www.aljazeera.com', 'https://www.aljazeera.com/xml/rss/all.xml', 'RSS', 'QA', 0.85, 'HIGH', 'world', NULL, NULL),
-- The New York Times
('The New York Times', 'https://www.nytimes.com', 'https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml', 'RSS', 'US', 0.90, 'HIGH', NULL, NULL, NULL),
('The New York Times', 'https://www.nytimes.com', 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', 'RSS', 'US', 0.90, 'NORMAL', 'world', NULL, NULL),
('The New York Times', 'https://www.nytimes.com', 'https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml', 'RSS', 'US', 0.90, 'NORMAL', 'politics', 'US', NULL),
('The New York Times', 'https://www.nytimes.com', 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml', 'RSS', 'US', 0.90, 'NORMAL', 'business', NULL, NULL),
('The New York Times', 'https://www.nytimes.com', 'https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml', 'RSS', 'US', 0.90, 'NORMAL', 'technology', NULL, NULL),
('The New York Times', 'https://www.nytimes.com', 'https://rss.nytimes.com/services/xml/rss/nyt/Health.xml', 'RSS', 'US', 0.90, 'NORMAL', 'health', NULL, NULL),
-- NPR
('NPR', 'https://www.npr.org', 'https://feeds.npr.org/1001/rss.xml', 'RSS', 'US', 0.88, 'HIGH', NULL, NULL, NULL),
('NPR', 'https://www.npr.org', 'https://feeds.npr.org/1004/rss.xml', 'RSS', 'US', 0.88, 'NORMAL', 'world', NULL, NULL),
-- Canada
('CBC News', 'https://www.cbc.ca/news', 'https://www.cbc.ca/webfeed/rss/rss-topstories', 'RSS', 'CA', 0.88, 'HIGH', NULL, NULL, NULL),
('CBC News', 'https://www.cbc.ca/news', 'https://www.cbc.ca/webfeed/rss/rss-canada', 'RSS', 'CA', 0.88, 'NORMAL', NULL, 'CA', NULL),
('CBC News', 'https://www.cbc.ca/news', 'https://www.cbc.ca/webfeed/rss/rss-world', 'RSS', 'CA', 0.88, 'NORMAL', 'world', NULL, NULL),
('CBC News', 'https://www.cbc.ca/news', 'https://www.cbc.ca/webfeed/rss/rss-business', 'RSS', 'CA', 0.88, 'NORMAL', 'business', NULL, NULL),
('CBC News', 'https://www.cbc.ca/news', 'https://www.cbc.ca/webfeed/rss/rss-technology', 'RSS', 'CA', 0.88, 'NORMAL', 'technology', NULL, NULL),
('Global News', 'https://globalnews.ca', 'https://globalnews.ca/feed/', 'RSS', 'CA', 0.80, 'NORMAL', NULL, 'CA', NULL),
-- India
('The Hindu', 'https://www.thehindu.com', 'https://www.thehindu.com/news/national/feeder/default.rss', 'RSS', 'IN', 0.85, 'NORMAL', NULL, 'IN', NULL),
('The Hindu', 'https://www.thehindu.com', 'https://www.thehindu.com/news/international/feeder/default.rss', 'RSS', 'IN', 0.85, 'NORMAL', 'world', NULL, NULL),
('The Hindu', 'https://www.thehindu.com', 'https://www.thehindu.com/business/feeder/default.rss', 'RSS', 'IN', 0.85, 'NORMAL', 'business', NULL, NULL),
('The Indian Express', 'https://indianexpress.com', 'https://indianexpress.com/section/india/feed/', 'RSS', 'IN', 0.82, 'NORMAL', NULL, 'IN', NULL),
('Hindustan Times', 'https://www.hindustantimes.com', 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml', 'RSS', 'IN', 0.80, 'NORMAL', NULL, 'IN', NULL),
-- Asia-Pacific
('ABC News (Australia)', 'https://www.abc.net.au/news', 'https://www.abc.net.au/news/feed/51120/rss.xml', 'RSS', 'AU', 0.88, 'NORMAL', NULL, NULL, NULL),
-- Business
('CNBC', 'https://www.cnbc.com', 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114', 'RSS', 'US', 0.85, 'NORMAL', 'business', NULL, NULL),
('CNBC', 'https://www.cnbc.com', 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664', 'RSS', 'US', 0.85, 'NORMAL', 'business', NULL, NULL),
-- Technology / AI / Cyber / Science
('TechCrunch', 'https://techcrunch.com', 'https://techcrunch.com/feed/', 'RSS', 'US', 0.78, 'NORMAL', 'technology', NULL, NULL),
('TechCrunch', 'https://techcrunch.com', 'https://techcrunch.com/category/artificial-intelligence/feed/', 'RSS', 'US', 0.78, 'NORMAL', 'ai', NULL, NULL),
('Ars Technica', 'https://arstechnica.com', 'https://feeds.arstechnica.com/arstechnica/index', 'RSS', 'US', 0.82, 'NORMAL', 'technology', NULL, NULL),
('BleepingComputer', 'https://www.bleepingcomputer.com', 'https://www.bleepingcomputer.com/feed/', 'RSS', 'US', 0.80, 'NORMAL', 'cybersecurity', NULL, NULL),
('NASA', 'https://www.nasa.gov', 'https://www.nasa.gov/news-release/feed/', 'RSS', 'US', 0.95, 'NORMAL', 'science', NULL, NULL),
-- Open data: hazards with precise coordinates
('USGS Earthquakes', 'https://earthquake.usgs.gov', 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson', 'USGS', 'US', 0.97, 'HIGH', 'environment', NULL, NULL),
('GDACS', 'https://www.gdacs.org', 'https://www.gdacs.org/xml/rss.xml', 'GDACS', NULL, 0.95, 'HIGH', 'environment', NULL, NULL),
-- GDELT DOC API: headline metadata (title + link) from wire services that no longer offer public RSS.
('GDELT', 'https://www.gdeltproject.org', 'https://api.gdeltproject.org/api/v2/doc/doc?query=(domain:reuters.com%20OR%20domain:apnews.com)%20sourcelang:english&mode=artlist&maxrecords=75&format=json&sort=datedesc&timespan=6h', 'GDELT', NULL, 0.90, 'NORMAL', NULL, NULL, NULL);
