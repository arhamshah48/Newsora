-- E2E only: disable real sources and register the three local fixture feeds.
UPDATE news_source SET active = false;
INSERT INTO news_source (name, website, feed_url, source_type, credibility_weight, priority) VALUES
 ('Fixture Wire A', 'http://127.0.0.1:8099', 'http://127.0.0.1:8099/feed-a.xml', 'RSS', 0.9, 'HIGH'),
 ('Fixture Wire B', 'http://127.0.0.1:8099', 'http://127.0.0.1:8099/feed-b.xml', 'RSS', 0.88, 'HIGH'),
 ('Fixture Wire C', 'http://127.0.0.1:8099', 'http://127.0.0.1:8099/feed-c.xml', 'RSS', 0.85, 'HIGH');
