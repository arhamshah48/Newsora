package com.whatsnewpeeps.web;

import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.repository.ArticleRepository;
import com.whatsnewpeeps.repository.IngestionRunRepository;
import com.whatsnewpeeps.service.LiveUpdateService;
import com.whatsnewpeeps.service.NewsSourceService;
import com.whatsnewpeeps.service.SchedulerService;
import com.whatsnewpeeps.web.dto.Dtos.ProviderStatus;
import com.whatsnewpeeps.web.dto.Dtos.StatusDto;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class StatusController {

    private final IngestionRunRepository runs;
    private final ArticleRepository articles;
    private final NewsSourceService sources;
    private final LiveUpdateService live;
    private final SchedulerService scheduler;
    private final AppProperties props;

    public StatusController(IngestionRunRepository runs, ArticleRepository articles, NewsSourceService sources,
                            LiveUpdateService live, SchedulerService scheduler, AppProperties props) {
        this.runs = runs;
        this.articles = articles;
        this.sources = sources;
        this.live = live;
        this.scheduler = scheduler;
        this.props = props;
    }

    /**
     * Real pipeline health. "lastSuccessfulUpdate" is the finish time of the last ingestion run in
     * which at least one provider responded; "stale" turns true when that is older than 3 general intervals.
     */
    @GetMapping("/status")
    public ResponseEntity<StatusDto> status() {
        Instant last = runs.lastSuccessfulFinish();
        Instant attempt = runs.findTopByOrderByStartedAtDesc().map(r -> r.startedAt).orElse(null);
        Duration staleAfter = Duration.ofMillis(Math.max(props.getSchedule().getGeneralMs(), props.getSchedule().getHighPriorityMs()) * 3);
        boolean stale = last == null || last.isBefore(Instant.now().minus(staleAfter));
        List<ProviderStatus> providers = sources.all().stream()
                .sorted(Comparator.comparing((NewsSource s) -> s.name).thenComparing(s -> s.id))
                .map(s -> new ProviderStatus(s.id, s.name, s.sourceType.name(), host(s.feedUrl), s.active,
                        s.active && s.consecutiveFailures == 0 && s.lastSuccessAt != null, s.lastSuccessAt, s.lastAttemptAt,
                        s.lastError, s.consecutiveFailures, s.backoffUntil, s.lastItemCount))
                .toList();
        int healthy = (int) providers.stream().filter(ProviderStatus::healthy).count();
        int total = (int) providers.stream().filter(ProviderStatus::active).count();
        StatusDto dto = new StatusDto(last, attempt, stale, props.getAi().isEnabled(),
                props.getAi().isEnabled() ? props.getAi().getModel() : null, articles.countByArchivedFalse(),
                healthy, total, live.clientCount(), Instant.now(), providers);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(dto);
    }

    @GetMapping(path = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        return live.subscribe();
    }

    /** Asks the backend to check high-priority sources now. Globally debounced to once per 2 minutes. */
    @PostMapping("/refresh")
    public Map<String, Object> refresh() {
        boolean started = scheduler.requestRefresh();
        return Map.of("started", started,
                "message", started ? "Checking sources for new stories" : "Sources were checked recently; showing the latest stored news");
    }

    private static String host(String url) {
        try { return URI.create(url).getHost(); } catch (Exception e) { return null; }
    }
}
