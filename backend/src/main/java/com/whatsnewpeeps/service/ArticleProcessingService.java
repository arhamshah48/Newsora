package com.whatsnewpeeps.service;

import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.domain.Article;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.geo.CountryGazetteer;
import com.whatsnewpeeps.provider.FetchedItem;
import com.whatsnewpeeps.repository.ArticleRepository;
import com.whatsnewpeeps.repository.NewsSourceRepository;
import com.whatsnewpeeps.text.TextUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

/**
 * Turns raw provider items into stored, sanitised articles, then enriches them:
 * geography -> categories -> entities -> excerpt -> story cluster.
 */
@Service
public class ArticleProcessingService {

    private static final Logger log = LoggerFactory.getLogger(ArticleProcessingService.class);

    private final ArticleRepository articles;
    private final NewsSourceRepository sources;
    private final DuplicateDetectionService duplicates;
    private final NewsCategorizationService categorization;
    private final StoryClusteringService clustering;
    private final CountryGazetteer gazetteer;
    private final AppProperties props;

    public ArticleProcessingService(ArticleRepository articles, NewsSourceRepository sources, DuplicateDetectionService duplicates,
                                    NewsCategorizationService categorization, StoryClusteringService clustering,
                                    CountryGazetteer gazetteer, AppProperties props) {
        this.articles = articles;
        this.sources = sources;
        this.duplicates = duplicates;
        this.categorization = categorization;
        this.clustering = clustering;
        this.gazetteer = gazetteer;
        this.props = props;
    }

    /** Sanitises and stores one item. Returns empty if invalid, too old, or a duplicate. */
    public Optional<Article> store(NewsSource source, FetchedItem item) {
        String url = TextUtils.safeHttpUrl(item.url());
        String publisher = TextUtils.plainText(item.publisher() != null ? item.publisher() : source.name, 120);
        String title = TextUtils.plainText(item.title(), 600);
        if (url == null || title == null || publisher == null) return Optional.empty();
        title = TextUtils.stripPublisherSuffix(title, publisher);
        if (title.length() < 12) return Optional.empty();

        Instant now = Instant.now();
        Instant published = item.publishedAt() != null ? item.publishedAt() : now;
        if (published.isAfter(now.plus(Duration.ofMinutes(10)))) published = now; // clock skew / bogus future dates
        if (published.isBefore(now.minus(Duration.ofHours(props.getIngestion().getMaxItemAgeHours())))) return Optional.empty();

        String normalized = TextUtils.normalizeTitle(title);
        String externalId = TextUtils.truncate(item.externalId() == null ? url : item.externalId(), 990);
        if (duplicates.isDuplicate(source.id, externalId, url, publisher, normalized)) return Optional.empty();

        Article a = new Article();
        a.externalId = externalId;
        a.title = title;
        a.titleNormalized = TextUtils.truncate(normalized, 590);
        a.description = TextUtils.plainText(item.description(), 1200);
        a.originalUrl = url;
        a.urlHash = DuplicateDetectionService.urlHash(url);
        a.imageUrl = TextUtils.safeHttpUrl(item.imageUrl());
        if (a.imageUrl != null && a.imageUrl.startsWith("http://")) a.imageUrl = "https://" + a.imageUrl.substring(7);
        a.sourceId = source.id;
        a.publisher = publisher;
        a.publishedAt = published;
        a.fetchedAt = now;
        a.processingState = "NEW";
        try {
            return Optional.of(articles.save(a));
        } catch (DataIntegrityViolationException e) {
            return Optional.empty(); // concurrent duplicate (unique url_hash / external id)
        }
    }

    /** Enriches and clusters unprocessed articles. Returns the number processed. */
    public int processPending() {
        int total = 0;
        clustering.resetRunBudget();
        Map<Long, NewsSource> sourceById = new HashMap<>();
        sources.findAll().forEach(s -> sourceById.put(s.id, s));
        while (true) {
            List<Article> batch = articles.findUnprocessed(PageRequest.of(0, 200));
            if (batch.isEmpty()) break;
            // Oldest first so clusters grow in publication order.
            batch = new ArrayList<>(batch);
            batch.sort(Comparator.comparing(a -> a.publishedAt));
            for (Article a : batch) {
                try {
                    enrich(a, sourceById.get(a.sourceId));
                    a.processingState = "PROCESSED";
                    articles.save(a);
                    clustering.assign(a);
                } catch (RuntimeException e) {
                    log.warn("Processing failed for article {}: {}", a.id, e.toString());
                    a.processingState = "FAILED";
                    articles.save(a);
                }
                total++;
            }
        }
        return total;
    }

    void enrich(Article a, NewsSource source) {
        var geo = gazetteer.analyze(a.title, a.description);
        a.countries = geo.countries().isEmpty() ? null : String.join(",", geo.countries().stream().limit(8).toList());
        a.country = geo.primary();
        a.region = geo.region();
        if (a.country == null && source != null && source.countryHint != null) {
            a.country = source.countryHint;
            a.region = gazetteer.navRegionOf(a.country);
        }
        if (a.region == null && source != null) a.region = source.regionHint;
        gazetteer.byIso(a.country).ifPresent(c -> { a.latitude = c.lat(); a.longitude = c.lon(); });

        var cls = categorization.classify(a.title, a.description, source == null ? null : source.categoryHint, geo.countries().size());
        a.primaryCategory = cls.primary();
        articles.clearCategories(a.id);
        articles.addCategories(a.id, cls.categories());

        List<String> entities = categorization.extractEntities(a.title, a.description);
        a.keywords = TextUtils.joinCsv(entities, 600);
        a.summary = NewsSummarizationService.excerpt(a.description, a.title);
        a.summaryType = a.summary == null ? null : "EXCERPT";
    }
}
