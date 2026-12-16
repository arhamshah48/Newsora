package com.whatsnewpeeps.service;

import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.repository.ArticleRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Background schedule. Runs inside the backend process regardless of whether anyone has the
 * website open. All intervals are configurable (see application.yml / README).
 */
@Service
public class SchedulerService {

    private static final Logger log = LoggerFactory.getLogger(SchedulerService.class);

    private final AppProperties props;
    private final NewsIngestionService ingestion;
    private final TrendingNewsService trending;
    private final NewsSummarizationService summarization;
    private final NewsRankingService ranking;
    private final MapEventService mapEvents;
    private final ArticleRepository articles;
    private final PipelineLock lock;
    private final AtomicLong lastManualTrigger = new AtomicLong();

    public SchedulerService(AppProperties props, NewsIngestionService ingestion, TrendingNewsService trending,
                            NewsSummarizationService summarization, NewsRankingService ranking, MapEventService mapEvents,
                            ArticleRepository articles, PipelineLock lock) {
        this.props = props;
        this.ingestion = ingestion;
        this.trending = trending;
        this.summarization = summarization;
        this.ranking = ranking;
        this.mapEvents = mapEvents;
        this.articles = articles;
        this.lock = lock;
    }

    @Scheduled(initialDelayString = "${app.schedule.initial-delay-ms:5000}", fixedDelayString = "${app.schedule.high-priority-ms:180000}")
    public void highPriority() {
        if (!props.getSchedule().isEnabled()) return;
        safely("high-priority ingestion", ingestion::runHighPriority);
    }

    @Scheduled(initialDelayString = "${app.schedule.initial-delay-ms:5000}", fixedDelayString = "${app.schedule.general-ms:600000}")
    public void general() {
        if (!props.getSchedule().isEnabled()) return;
        safely("general ingestion", ingestion::runGeneral);
    }

    @Scheduled(initialDelayString = "${app.schedule.trending-initial-delay-ms:90000}", fixedDelayString = "${app.schedule.trending-ms:1800000}")
    public void trendingJob() {
        if (!props.getSchedule().isEnabled()) return;
        safely("trending", () -> lock.run(trending::recalculate));
    }

    /** Periodic re-ranking (recency decays), breaking-status expiry and catch-up AI summaries. */
    @Scheduled(initialDelayString = "${app.schedule.maintenance-ms:900000}", fixedDelayString = "${app.schedule.maintenance-ms:900000}")
    public void maintenance() {
        if (!props.getSchedule().isEnabled()) return;
        safely("maintenance", () -> lock.run(() -> {
            summarization.summarizeTopStories();
            ranking.rerank();
            mapEvents.rebuildNewsMarkers();
        }));
    }

    @Scheduled(cron = "${app.schedule.archival-cron:0 30 3 * * *}")
    public void archival() {
        if (!props.getSchedule().isEnabled()) return;
        safely("archival", () -> lock.run(() -> {
            var ing = props.getIngestion();
            int archived = articles.archiveOlderThan(Instant.now().minus(Duration.ofDays(ing.getArchiveAfterDays())));
            int deleted = articles.deleteOlderThan(Instant.now().minus(Duration.ofDays(ing.getDeleteAfterDays())));
            log.info("Archival: {} archived, {} deleted", archived, deleted);
        }));
    }

    /**
     * User-requested refresh. Debounced globally (at most once every 2 minutes) so the public button
     * cannot be used to hammer publishers. Returns false when throttled or a run is in progress.
     */
    public boolean requestRefresh() {
        long now = System.currentTimeMillis();
        long last = lastManualTrigger.get();
        if (now - last < 120_000 || lock.isBusy() || !lastManualTrigger.compareAndSet(last, now)) return false;
        Thread.ofVirtual().name("manual-refresh").start(() -> safely("manual refresh", ingestion::runHighPriority));
        return true;
    }

    private void safely(String name, Runnable r) {
        try {
            r.run();
        } catch (RuntimeException e) {
            log.error("Job '{}' failed", name, e);
        }
    }
}
