package com.whatsnewpeeps.service;

import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.domain.IngestionRun;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.provider.*;
import com.whatsnewpeeps.repository.IngestionRunRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Fetches sources in parallel, stores new items, then runs processing, AI summarisation, ranking
 * and map rebuilding. A failing provider never blocks the others. Runs are recorded so the UI can
 * show the real time of the last successful update.
 */
@Service
public class NewsIngestionService {

    private static final Logger log = LoggerFactory.getLogger(NewsIngestionService.class);

    private final NewsSourceService sources;
    private final ProviderRegistry providers;
    private final ArticleProcessingService processing;
    private final NewsSummarizationService summarization;
    private final NewsRankingService ranking;
    private final MapEventService mapEvents;
    private final LiveUpdateService live;
    private final IngestionRunRepository runs;
    private final CacheManager caches;
    private final PipelineLock lock;
    private final ExecutorService pool;

    public NewsIngestionService(NewsSourceService sources, ProviderRegistry providers, ArticleProcessingService processing,
                                NewsSummarizationService summarization, NewsRankingService ranking, MapEventService mapEvents,
                                LiveUpdateService live, IngestionRunRepository runs, CacheManager caches, PipelineLock lock,
                                AppProperties props) {
        this.sources = sources;
        this.providers = providers;
        this.processing = processing;
        this.summarization = summarization;
        this.ranking = ranking;
        this.mapEvents = mapEvents;
        this.live = live;
        this.runs = runs;
        this.caches = caches;
        this.lock = lock;
        this.pool = Executors.newFixedThreadPool(Math.max(1, props.getIngestion().getFetchThreads()), r -> {
            Thread t = new Thread(r, "fetch");
            t.setDaemon(true);
            return t;
        });
    }

    public record RunResult(int sourcesOk, int sourcesFailed, int newArticles, int newHazards) {}

    public RunResult runHighPriority() {
        return run("high-priority", sources.active().stream().filter(NewsSource::isHighPriority).toList());
    }

    public RunResult runGeneral() {
        return run("general", sources.active().stream().filter(s -> !s.isHighPriority()).toList());
    }

    public RunResult runAll() {
        return run("all", sources.active());
    }

    private RunResult run(String job, List<NewsSource> targets) {
        if (targets.isEmpty()) return new RunResult(0, 0, 0, 0);
        final RunResult[] result = new RunResult[1];
        lock.run(() -> result[0] = doRun(job, targets));
        return result[0];
    }

    private RunResult doRun(String job, List<NewsSource> targets) {
        IngestionRun run = new IngestionRun();
        run.job = job;
        run.startedAt = Instant.now();
        run = runs.save(run);

        AtomicInteger ok = new AtomicInteger(), failed = new AtomicInteger(), newArticles = new AtomicInteger(), newHazards = new AtomicInteger();
        List<Future<?>> futures = new ArrayList<>();
        for (NewsSource s : targets) {
            if (sources.inBackoff(s)) continue;
            futures.add(pool.submit(() -> fetchOne(s, ok, failed, newArticles, newHazards)));
        }
        for (Future<?> f : futures) {
            try { f.get(3, TimeUnit.MINUTES); }
            catch (TimeoutException e) { f.cancel(true); failed.incrementAndGet(); }
            catch (Exception e) { log.warn("Fetch task error: {}", e.toString()); }
        }

        String message = null;
        try {
            int processed = processing.processPending();
            summarization.summarizeTopStories();
            ranking.rerank();
            mapEvents.rebuildNewsMarkers();
            message = "processed=" + processed;
        } catch (RuntimeException e) {
            log.error("Post-ingestion processing failed", e);
            message = "processing error: " + e.getClass().getSimpleName();
        }

        run.finishedAt = Instant.now();
        run.sourcesOk = ok.get();
        run.sourcesFailed = failed.get();
        run.newArticles = newArticles.get();
        // A run only counts as successful if at least one source actually answered.
        run.success = ok.get() > 0;
        run.message = message;
        runs.save(run);

        caches.getCacheNames().forEach(n -> { var c = caches.getCache(n); if (c != null) c.clear(); });
        if (run.success) {
            live.broadcast("update", Map.of(
                    "newArticles", newArticles.get(),
                    "newHazards", newHazards.get(),
                    "finishedAt", run.finishedAt.toString()));
        }
        log.info("Ingestion [{}]: {} ok, {} failed, {} new articles, {} new hazards", job, ok.get(), failed.get(),
                newArticles.get(), newHazards.get());
        return new RunResult(ok.get(), failed.get(), newArticles.get(), newHazards.get());
    }

    private void fetchOne(NewsSource s, AtomicInteger ok, AtomicInteger failed, AtomicInteger newArticles, AtomicInteger newHazards) {
        NewsProvider provider = providers.forType(s.sourceType).orElse(null);
        if (provider == null) return;
        try {
            FetchOutcome out = provider.fetch(s);
            int added = 0;
            for (FetchedItem item : out.items()) {
                if (item.isHazard()) {
                    if (mapEvents.upsertHazard(item)) newHazards.incrementAndGet();
                } else if (processing.store(s, item).isPresent()) {
                    added++;
                }
            }
            newArticles.addAndGet(added);
            sources.recordSuccess(s, out.items().size(), out.etag(), out.lastModified());
            ok.incrementAndGet();
        } catch (ProviderException e) {
            sources.recordFailure(s, e);
            failed.incrementAndGet();
        } catch (RuntimeException e) {
            sources.recordFailure(s, new ProviderException("Unexpected: " + e.getClass().getSimpleName(), e));
            failed.incrementAndGet();
        }
    }
}
