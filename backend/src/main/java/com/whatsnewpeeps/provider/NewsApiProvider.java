package com.whatsnewpeeps.provider;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.domain.SourceType;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * NewsAPI.org top headlines. Only active when NEWSAPI_KEY is configured; the key is sent from the
 * backend only. Note: NewsAPI's free developer plan does not permit production use.
 */
@Component
public class NewsApiProvider implements NewsProvider {

    private final HttpFetcher http;
    private final AppProperties props;
    private final ObjectMapper mapper = new ObjectMapper();

    public NewsApiProvider(HttpFetcher http, AppProperties props) {
        this.http = http;
        this.props = props;
    }

    @Override
    public SourceType type() { return SourceType.NEWSAPI; }

    @Override
    public FetchOutcome fetch(NewsSource source) throws ProviderException {
        String key = props.getProviders().getNewsApiKey();
        if (key == null || key.isBlank()) throw new ProviderException("NEWSAPI_KEY not configured", (Throwable) null);
        HttpFetcher.Response res = http.get(source.feedUrl, null, null, Map.of("X-Api-Key", key));
        try {
            JsonNode root = mapper.readTree(res.body());
            if (!"ok".equals(root.path("status").asText())) {
                throw new ProviderException("NewsAPI error: " + root.path("code").asText("unknown"), (Throwable) null);
            }
            List<FetchedItem> items = new ArrayList<>();
            for (JsonNode a : root.path("articles")) {
                String url = a.path("url").asText(null);
                String title = a.path("title").asText(null);
                if (url == null || title == null || "[Removed]".equals(title)) continue;
                Instant published = null;
                try { published = Instant.parse(a.path("publishedAt").asText()); } catch (Exception ignored) { }
                items.add(new FetchedItem(url, title, a.path("description").asText(null), url,
                        a.path("urlToImage").asText(null), published, a.path("source").path("name").asText(source.name), null));
            }
            return new FetchOutcome(items, false, null, null);
        } catch (ProviderException e) {
            throw e;
        } catch (Exception e) {
            throw new ProviderException("Invalid NewsAPI response", e);
        }
    }
}
