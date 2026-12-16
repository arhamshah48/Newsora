package com.whatsnewpeeps.provider;

import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.domain.SourceType;
import org.springframework.stereotype.Component;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * GDACS (UN / European Commission Global Disaster Alert and Coordination System) RSS.
 * Earthquakes are skipped here because USGS supplies them; cyclones, floods and droughts become
 * weather events, volcanoes / wildfires / tsunamis become natural-disaster events.
 */
@Component
public class GdacsProvider implements NewsProvider {

    private static final String GDACS_NS = "http://www.gdacs.org";
    private static final String GEO_NS = "http://www.w3.org/2003/01/geo/wgs84_pos#";

    private final HttpFetcher http;

    public GdacsProvider(HttpFetcher http) {
        this.http = http;
    }

    @Override
    public SourceType type() { return SourceType.GDACS; }

    @Override
    public FetchOutcome fetch(NewsSource source) throws ProviderException {
        HttpFetcher.Response res = http.get(source.feedUrl, source.etag, source.lastModified, null);
        if (res.notModified()) return FetchOutcome.notModified(source.etag, source.lastModified);
        return new FetchOutcome(parse(res.body()), false, res.etag(), res.lastModified());
    }

    public List<FetchedItem> parse(byte[] body) throws ProviderException {
        try {
            Document doc = SecureXml.parse(body);
            NodeList nodes = doc.getElementsByTagName("item");
            List<FetchedItem> items = new ArrayList<>();
            for (int i = 0; i < nodes.getLength(); i++) {
                Element item = (Element) nodes.item(i);
                String type = text(item, GDACS_NS, "eventtype");
                if (type == null || "EQ".equals(type)) continue;
                String alert = text(item, GDACS_NS, "alertlevel");
                String lat = text(item, GEO_NS, "lat");
                String lon = text(item, GEO_NS, "long");
                if (lat == null || lon == null) continue;
                String kind = switch (type) {
                    case "TC", "FL", "DR" -> "WEATHER";
                    default -> "DISASTER";
                };
                String label = switch (type) {
                    case "TC" -> "Tropical cyclone"; case "FL" -> "Flood"; case "DR" -> "Drought";
                    case "VO" -> "Volcano"; case "WF" -> "Wildfire"; case "TS" -> "Tsunami"; default -> "Disaster";
                };
                String title = plain(item, "title");
                String link = plain(item, "link");
                String guid = plain(item, "guid");
                String pub = plain(item, "pubDate");
                Instant published = null;
                try { published = ZonedDateTime.parse(pub, DateTimeFormatter.RFC_1123_DATE_TIME).toInstant(); } catch (Exception ignored) { }
                String iso3 = text(item, GDACS_NS, "iso3");
                items.add(new FetchedItem("gdacs:" + (guid != null ? guid : link), title, plain(item, "description"), link, null,
                        published, "GDACS",
                        new FetchedItem.Hazard(kind, alert == null ? null : alert.toLowerCase(Locale.ROOT),
                                Double.parseDouble(lat), Double.parseDouble(lon), iso3, label)));
            }
            return items;
        } catch (Exception e) {
            throw new ProviderException("Invalid GDACS response", e);
        }
    }

    private static String text(Element parent, String ns, String local) {
        NodeList l = parent.getElementsByTagNameNS(ns, local);
        return l.getLength() == 0 ? null : l.item(0).getTextContent().trim();
    }

    private static String plain(Element parent, String tag) {
        NodeList l = parent.getElementsByTagName(tag);
        return l.getLength() == 0 ? null : l.item(0).getTextContent().trim();
    }
}
