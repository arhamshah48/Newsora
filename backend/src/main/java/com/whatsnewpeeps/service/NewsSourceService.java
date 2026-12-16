package com.whatsnewpeeps.service;

import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.domain.SourceType;
import com.whatsnewpeeps.provider.ProviderException;
import com.whatsnewpeeps.repository.NewsSourceRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

/** Source catalogue management and provider health bookkeeping (failures, backoff, last success). */
@Service
public class NewsSourceService {

    private static final Logger log = LoggerFactory.getLogger(NewsSourceService.class);

    private final NewsSourceRepository repo;
    private final AppProperties props;

    public NewsSourceService(NewsSourceRepository repo, AppProperties props) {
        this.repo = repo;
        this.props = props;
    }

    /** Registers NewsAPI sources when a key is configured (and only then). */
    @EventListener(ApplicationReadyEvent.class)
    public void registerOptionalProviders() {
        String key = props.getProviders().getNewsApiKey();
        if (key == null || key.isBlank()) return;
        for (String cc : props.getProviders().getNewsApiCountries().split(",")) {
            String code = cc.trim().toLowerCase(Locale.ROOT);
            if (!code.matches("[a-z]{2}")) continue;
            String url = "https://newsapi.org/v2/top-headlines?country=" + code + "&pageSize=50";
            if (repo.existsByFeedUrl(url)) continue;
            NewsSource s = new NewsSource();
            s.name = "NewsAPI";
            s.website = "https://newsapi.org";
            s.feedUrl = url;
            s.sourceType = SourceType.NEWSAPI;
            s.credibilityWeight = 0.75;
            s.priority = "NORMAL";
            s.countryHint = code.toUpperCase(Locale.ROOT).replace("GB", "GB");
            repo.save(s);
            log.info("Registered NewsAPI source for '{}'", code);
        }
    }

    public List<NewsSource> active() { return repo.findByActiveTrueOrderByIdAsc(); }

    public List<NewsSource> all() { return repo.findAll(); }

    public boolean inBackoff(NewsSource s) {
        return s.backoffUntil != null && s.backoffUntil.isAfter(Instant.now());
    }

    public void recordSuccess(NewsSource s, int items, String etag, String lastModified) {
        Instant now = Instant.now();
        s.lastAttemptAt = now;
        s.lastSuccessAt = now;
        s.lastError = null;
        s.consecutiveFailures = 0;
        s.backoffUntil = null;
        s.lastItemCount = items;
        if (etag != null) s.etag = etag.length() > 290 ? null : etag;
        if (lastModified != null) s.lastModified = lastModified.length() > 95 ? null : lastModified;
        repo.save(s);
    }

    /** Failure with exponential backoff (2, 4, 8 ... capped at 120 minutes) or the provider's Retry-After. */
    public void recordFailure(NewsSource s, ProviderException e) {
        s.lastAttemptAt = Instant.now();
        s.consecutiveFailures++;
        String msg = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        s.lastError = msg.length() > 990 ? msg.substring(0, 990) : msg;
        Duration backoff = e.retryAfter() != null ? e.retryAfter()
                : Duration.ofMinutes(Math.min(120, (long) Math.pow(2, Math.min(7, s.consecutiveFailures))));
        if (s.consecutiveFailures >= 2 || e.retryAfter() != null) s.backoffUntil = Instant.now().plus(backoff);
        repo.save(s);
        log.warn("Source {} ({}) failed [{}x]: {}", s.id, s.feedUrl, s.consecutiveFailures, s.lastError);
    }
}
