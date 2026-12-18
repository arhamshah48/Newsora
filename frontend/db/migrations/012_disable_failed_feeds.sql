SET search_path TO wnp;

-- Feeds from 011 that failed in production on their first runs (HTTP 404/403, not RSS, or a broken certificate).
-- Switched off rather than retried forever; their reach and trust figures stay for the record.
UPDATE news_source SET active = false
WHERE feed_url IN (
  'https://www.news.com.au/content-feeds/latest-news-national/',      -- not RSS
  'https://www.9news.com.au/rss',                                       -- 404
  'https://www.ctvnews.ca/rss/ctvnews-ca-top-stories-public-rss-1.822009', -- 404
  'https://nationalpost.com/feed/',                                     -- not RSS
  'https://www.cp24.com/rss/cp24-news-rss-1.1981608',                   -- 404
  'https://www.the-star.co.ke/rss',                                     -- 404
  'https://guardian.ng/feed/',                                          -- 403
  'https://mothership.sg/feed/',                                        -- not RSS
  'https://feeds.news24.com/articles/news24/TopStories/rss',           -- 403
  'https://www.sabcnews.com/sabcnews/feed/',                            -- certificate error
  'https://mg.co.za/feed/',                                             -- 404
  'https://www.timeslive.co.za/rss/'                                    -- 404
);
