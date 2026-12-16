package com.whatsnewpeeps.provider;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.domain.SourceType;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** USGS real-time earthquake GeoJSON feed (public domain). Supplies exact epicentre coordinates. */
@Component
public class UsgsEarthquakeProvider implements NewsProvider {

    private final HttpFetcher http;
    private final ObjectMapper mapper = new ObjectMapper();

    public UsgsEarthquakeProvider(HttpFetcher http) {
        this.http = http;
    }

    @Override
    public SourceType type() { return SourceType.USGS; }

    @Override
    public FetchOutcome fetch(NewsSource source) throws ProviderException {
        HttpFetcher.Response res = http.get(source.feedUrl, source.etag, source.lastModified, null);
        if (res.notModified()) return FetchOutcome.notModified(source.etag, source.lastModified);
        return new FetchOutcome(parse(res.body()), false, res.etag(), res.lastModified());
    }

    public List<FetchedItem> parse(byte[] body) throws ProviderException {
        try {
            JsonNode root = mapper.readTree(body);
            List<FetchedItem> items = new ArrayList<>();
            for (JsonNode f : root.path("features")) {
                JsonNode p = f.path("properties");
                JsonNode coords = f.path("geometry").path("coordinates");
                if (coords.size() < 2 || !p.has("mag") || p.path("mag").isNull()) continue;
                double mag = p.path("mag").asDouble();
                String severity = mag >= 7 ? "red" : mag >= 6 ? "orange" : mag >= 5 ? "yellow" : "green";
                String title = p.path("title").asText("M " + mag + " earthquake");
                items.add(new FetchedItem("usgs:" + f.path("id").asText(), title, null, p.path("url").asText(null), null,
                        Instant.ofEpochMilli(p.path("time").asLong()), "USGS",
                        new FetchedItem.Hazard("DISASTER", severity, coords.get(1).asDouble(), coords.get(0).asDouble(), null,
                                "Earthquake")));
            }
            return items;
        } catch (Exception e) {
            throw new ProviderException("Invalid USGS response", e);
        }
    }
}
