package com.whatsnewpeeps.provider;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.domain.SourceType;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * GDELT DOC 2.0 API (open data). Returns headline metadata (title, link, domain, time); no article
 * text is retrieved. The configured query decides which publishers are included.
 */
@Component
public class GdeltProvider implements NewsProvider {

    private static final DateTimeFormatter SEEN = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'");
    private static final Map<String, String> PUBLISHERS = Map.ofEntries(
            Map.entry("reuters.com", "Reuters"), Map.entry("apnews.com", "Associated Press"),
            Map.entry("bbc.com", "BBC News"), Map.entry("bbc.co.uk", "BBC News"), Map.entry("cnn.com", "CNN"),
            Map.entry("aljazeera.com", "Al Jazeera"), Map.entry("theguardian.com", "The Guardian"),
            Map.entry("nytimes.com", "The New York Times"), Map.entry("washingtonpost.com", "The Washington Post"),
            Map.entry("bloomberg.com", "Bloomberg"), Map.entry("cnbc.com", "CNBC"), Map.entry("ft.com", "Financial Times"),
            Map.entry("cbc.ca", "CBC News"), Map.entry("ctvnews.ca", "CTV News"), Map.entry("globalnews.ca", "Global News"),
            Map.entry("thehindu.com", "The Hindu"), Map.entry("indianexpress.com", "The Indian Express"),
            Map.entry("hindustantimes.com", "Hindustan Times"), Map.entry("ndtv.com", "NDTV"));

    private final HttpFetcher http;
    private final ObjectMapper mapper = new ObjectMapper();

    public GdeltProvider(HttpFetcher http) {
        this.http = http;
    }

    @Override
    public SourceType type() { return SourceType.GDELT; }

    @Override
    public FetchOutcome fetch(NewsSource source) throws ProviderException {
        HttpFetcher.Response res = http.get(source.feedUrl, null, null, null);
        return new FetchOutcome(parse(res.body()), false, null, null);
    }

    public List<FetchedItem> parse(byte[] body) throws ProviderException {
        JsonNode root;
        try {
            root = mapper.readTree(body);
        } catch (Exception e) {
            // GDELT answers query errors with a plain-text message instead of JSON.
            throw new ProviderException("GDELT returned a non-JSON response", e);
        }
        List<FetchedItem> items = new ArrayList<>();
        for (JsonNode a : root.path("articles")) {
            String url = a.path("url").asText(null);
            String title = a.path("title").asText(null);
            if (url == null || title == null || !"English".equalsIgnoreCase(a.path("language").asText("English"))) continue;
            String domain = a.path("domain").asText("").toLowerCase(Locale.ROOT).replaceFirst("^www\\.", "");
            String publisher = PUBLISHERS.getOrDefault(domain, domain);
            Instant seen = null;
            try {
                seen = LocalDateTime.parse(a.path("seendate").asText(), SEEN).toInstant(ZoneOffset.UTC);
            } catch (Exception ignored) { }
            String image = a.path("socialimage").asText(null);
            items.add(new FetchedItem(url, title, null, url, image == null || image.isBlank() ? null : image, seen, publisher, null));
        }
        return items;
    }
}
