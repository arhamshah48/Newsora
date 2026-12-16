package com.whatsnewpeeps.provider;

import com.rometools.rome.feed.synd.SyndContent;
import com.rometools.rome.feed.synd.SyndEnclosure;
import com.rometools.rome.feed.synd.SyndEntry;
import com.rometools.rome.feed.synd.SyndFeed;
import com.rometools.rome.io.SyndFeedInput;
import com.rometools.rome.io.XmlReader;
import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.domain.SourceType;
import org.jdom2.Element;
import org.jsoup.Jsoup;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

/** RSS 0.9x/1.0/2.0 and Atom feeds published by news organisations for syndication. */
@Component
public class RssFeedProvider implements NewsProvider {

    private final HttpFetcher http;
    private final AppProperties props;

    public RssFeedProvider(HttpFetcher http, AppProperties props) {
        this.http = http;
        this.props = props;
    }

    @Override
    public SourceType type() { return SourceType.RSS; }

    @Override
    public FetchOutcome fetch(NewsSource source) throws ProviderException {
        HttpFetcher.Response res = http.get(source.feedUrl, source.etag, source.lastModified, null);
        if (res.notModified()) return FetchOutcome.notModified(source.etag, source.lastModified);
        return new FetchOutcome(parse(res.body(), source.name, props.getIngestion().getMaxItemsPerFeed()), false, res.etag(), res.lastModified());
    }

    /** Parses feed bytes. Doctype declarations are rejected (XXE protection). */
    public static List<FetchedItem> parse(byte[] body, String publisher, int maxItems) throws ProviderException {
        SyndFeed feed;
        try {
            SyndFeedInput input = new SyndFeedInput();
            input.setAllowDoctypes(false);
            feed = input.build(new XmlReader(new ByteArrayInputStream(body)));
        } catch (Exception e) {
            throw new ProviderException("Invalid feed: " + e.getClass().getSimpleName(), e);
        }
        List<FetchedItem> items = new ArrayList<>();
        for (SyndEntry e : feed.getEntries()) {
            if (items.size() >= maxItems) break;
            String link = e.getLink();
            if (link == null && !e.getLinks().isEmpty()) link = e.getLinks().get(0).getHref();
            if (e.getTitle() == null || link == null) continue;
            String description = e.getDescription() != null ? e.getDescription().getValue() : null;
            if (description == null && !e.getContents().isEmpty()) {
                SyndContent c = e.getContents().get(0);
                description = c.getValue();
            }
            Date d = e.getPublishedDate() != null ? e.getPublishedDate() : e.getUpdatedDate();
            Instant published = d != null ? d.toInstant() : null;
            String externalId = e.getUri() != null && !e.getUri().isBlank() ? e.getUri() : link;
            items.add(new FetchedItem(externalId, e.getTitle(), description, link, findImage(e, description), published, publisher, null));
        }
        return items;
    }

    private static String findImage(SyndEntry e, String descriptionHtml) {
        String best = null;
        int bestWidth = -1;
        for (Element el : e.getForeignMarkup()) {
            String name = el.getName();
            if ("thumbnail".equals(name) || "content".equals(name) && isImage(el)) {
                String url = el.getAttributeValue("url");
                int w = parseInt(el.getAttributeValue("width"));
                if (url != null && w >= bestWidth) { best = url; bestWidth = w; }
            }
            if ("group".equals(name)) {
                for (Element child : el.getChildren()) {
                    if (("content".equals(child.getName()) && isImage(child)) || "thumbnail".equals(child.getName())) {
                        String url = child.getAttributeValue("url");
                        int w = parseInt(child.getAttributeValue("width"));
                        if (url != null && w >= bestWidth) { best = url; bestWidth = w; }
                    }
                }
            }
        }
        if (best != null) return best;
        for (SyndEnclosure enc : e.getEnclosures()) {
            if (enc.getType() != null && enc.getType().startsWith("image/") && enc.getUrl() != null) return enc.getUrl();
        }
        if (descriptionHtml != null && descriptionHtml.contains("<img")) {
            var img = Jsoup.parse(descriptionHtml).selectFirst("img[src]");
            if (img != null) return img.attr("src");
        }
        return null;
    }

    private static boolean isImage(Element el) {
        String medium = el.getAttributeValue("medium");
        String type = el.getAttributeValue("type");
        return "image".equals(medium) || (type != null && type.startsWith("image/")) || (medium == null && type == null);
    }

    private static int parseInt(String s) {
        try { return s == null ? 0 : Integer.parseInt(s.trim()); } catch (NumberFormatException e) { return 0; }
    }
}
