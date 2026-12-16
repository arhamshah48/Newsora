package com.whatsnewpeeps.service;

import com.whatsnewpeeps.domain.MapEvent;
import com.whatsnewpeeps.domain.StoryCluster;
import com.whatsnewpeeps.geo.CountryGazetteer;
import com.whatsnewpeeps.provider.FetchedItem;
import com.whatsnewpeeps.repository.ArticleRepository;
import com.whatsnewpeeps.repository.MapEventRepository;
import com.whatsnewpeeps.repository.StoryClusterRepository;
import com.whatsnewpeeps.text.TextUtils;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Map markers. Two kinds, never mixed up:
 *  - EXACT, verified=true: hazards from official monitoring feeds (USGS, GDACS) with the coordinates they publish.
 *  - COUNTRY, verified=false: news stories placed at the country's label point, because reports rarely
 *    contain precise locations. The UI labels these as country-level indicators.
 */
@Service
public class MapEventService {

    private final MapEventRepository events;
    private final StoryClusterRepository clusters;
    private final ArticleRepository articles;
    private final CountryGazetteer gazetteer;

    public MapEventService(MapEventRepository events, StoryClusterRepository clusters, ArticleRepository articles,
                           CountryGazetteer gazetteer) {
        this.events = events;
        this.clusters = clusters;
        this.articles = articles;
        this.gazetteer = gazetteer;
    }

    /** Upserts a hazard from an official feed. Returns true if it was new. */
    public boolean upsertHazard(FetchedItem item) {
        var h = item.hazard();
        if (h == null || Math.abs(h.lat()) > 90 || Math.abs(h.lon()) > 180) return false;
        String key = TextUtils.truncate(item.externalId(), 290);
        MapEvent e = events.findByExternalKey(key).orElse(null);
        boolean created = e == null;
        if (created) e = new MapEvent();
        e.externalKey = key;
        e.title = TextUtils.plainText(item.title(), 600);
        if (e.title == null) e.title = h.label();
        e.eventType = h.type();
        e.latitude = h.lat();
        e.longitude = h.lon();
        e.precision = "EXACT";
        e.verified = true;
        e.severity = h.severity();
        e.sourceUrl = TextUtils.safeHttpUrl(item.url());
        e.eventTime = item.publishedAt();
        events.save(e);
        return created;
    }

    /** Rebuilds country-level news markers from current top stories. */
    @Transactional
    public void rebuildNewsMarkers() {
        events.deleteNewsDerived();
        Instant since = Instant.now().minus(Duration.ofHours(48));
        List<StoryCluster> top = clusters.topSince(since, PageRequest.of(0, 250));
        int majorCount = 0;
        for (StoryCluster c : top) {
            if (c.country == null) continue;
            var country = gazetteer.byIso(c.country).orElse(null);
            if (country == null) continue;
            List<String> types = new ArrayList<>();
            if ("BREAKING".equals(c.status)) types.add("BREAKING");
            if (majorCount < 40 && c.publisherCount >= 2) { types.add("MAJOR"); majorCount++; }
            String cat = c.primaryCategory == null ? "" : c.primaryCategory;
            if (cat.equals("business")) types.add("ECONOMIC");
            if (cat.equals("cybersecurity")) types.add("CYBER");
            if (types.isEmpty() && (cat.equals("environment"))) {
                // Disaster/weather reports from news get country-level markers too (not "verified").
                String text = c.primaryHeadline.toLowerCase(Locale.ROOT);
                if (text.matches(".*\\b(flood|floods|flooding|storm|cyclone|hurricane|typhoon|heatwave|blizzard|tornado|monsoon|drought)\\b.*")) types.add("WEATHER");
                else if (text.matches(".*\\b(earthquake|wildfire|wildfires|volcano|eruption|tsunami|landslide)\\b.*")) types.add("DISASTER");
            }
            for (String type : types) {
                MapEvent e = new MapEvent();
                e.externalKey = "cluster:" + c.id + ":" + type;
                e.title = TextUtils.truncate(c.primaryHeadline, 590);
                e.eventType = type;
                e.country = c.country;
                e.latitude = country.lat();
                e.longitude = country.lon();
                e.precision = "COUNTRY";
                e.verified = false;
                e.clusterId = c.id;
                e.severity = c.status;
                e.eventTime = c.lastUpdatedAt;
                events.save(e);
            }
        }
        events.deleteHazardsBefore(Instant.now().minus(Duration.ofDays(7)));
    }
}
