package com.whatsnewpeeps.web;

import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.domain.SourceType;
import com.whatsnewpeeps.repository.NewsSourceRepository;
import com.whatsnewpeeps.service.NewsIngestionService;
import com.whatsnewpeeps.text.TextUtils;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;

import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

/**
 * Operator-only source management. Disabled unless ADMIN_TOKEN is set; requests must send it in
 * the X-Admin-Token header. This is not a user account system - readers never need it.
 */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AppProperties props;
    private final NewsSourceRepository sources;
    private final NewsIngestionService ingestion;

    public AdminController(AppProperties props, NewsSourceRepository sources, NewsIngestionService ingestion) {
        this.props = props;
        this.sources = sources;
        this.ingestion = ingestion;
    }

    public record SourceRequest(@NotBlank @Size(max = 120) String name, @NotBlank @Size(max = 500) String website,
                                @NotBlank @Size(max = 1000) String feedUrl, @NotNull SourceType sourceType,
                                @Pattern(regexp = "^[A-Z]{2}$") String country,
                                @DecimalMin("0.0") @DecimalMax("1.0") double credibilityWeight,
                                @Pattern(regexp = "HIGH|NORMAL") String priority,
                                @Pattern(regexp = "^[a-z-]{2,40}$") String categoryHint,
                                @Pattern(regexp = "^[A-Z]{2}$") String countryHint,
                                @Pattern(regexp = "^[a-z-]{2,40}$") String regionHint) {}

    public record SourcePatch(Boolean active, @DecimalMin("0.0") @DecimalMax("1.0") Double credibilityWeight,
                              @Pattern(regexp = "HIGH|NORMAL") String priority) {}

    private void authorize(String token) {
        String expected = props.getSecurity().getAdminToken();
        if (expected == null || expected.isBlank() || token == null
                || !MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), token.getBytes(StandardCharsets.UTF_8))) {
            throw new SecurityException("forbidden");
        }
    }

    @GetMapping("/sources")
    public List<NewsSource> list(@RequestHeader(value = "X-Admin-Token", required = false) String token) {
        authorize(token);
        return sources.findAll();
    }

    @PostMapping("/sources")
    public NewsSource create(@RequestHeader(value = "X-Admin-Token", required = false) String token,
                             @Valid @RequestBody SourceRequest r) {
        authorize(token);
        if (TextUtils.safeHttpUrl(r.feedUrl()) == null || !r.feedUrl().startsWith("https://")) {
            throw new IllegalArgumentException("feedUrl must be https");
        }
        NewsSource s = new NewsSource();
        s.name = r.name();
        s.website = r.website();
        s.feedUrl = r.feedUrl();
        s.sourceType = r.sourceType();
        s.country = r.country();
        s.credibilityWeight = r.credibilityWeight();
        s.priority = r.priority() == null ? "NORMAL" : r.priority();
        s.categoryHint = r.categoryHint();
        s.countryHint = r.countryHint();
        s.regionHint = r.regionHint();
        return sources.save(s);
    }

    @PatchMapping("/sources/{id}")
    public NewsSource patch(@RequestHeader(value = "X-Admin-Token", required = false) String token,
                            @PathVariable long id, @Valid @RequestBody SourcePatch p) {
        authorize(token);
        NewsSource s = sources.findById(id).orElseThrow(() -> new NotFoundException("Unknown source"));
        if (p.active() != null) s.active = p.active();
        if (p.credibilityWeight() != null) s.credibilityWeight = p.credibilityWeight();
        if (p.priority() != null) s.priority = p.priority();
        if (Boolean.TRUE.equals(p.active())) { s.backoffUntil = null; s.consecutiveFailures = 0; }
        return sources.save(s);
    }

    /** Runs a full ingestion synchronously (all active sources). */
    @PostMapping("/ingest")
    public Map<String, Object> ingest(@RequestHeader(value = "X-Admin-Token", required = false) String token) {
        authorize(token);
        var r = ingestion.runAll();
        return Map.of("sourcesOk", r.sourcesOk(), "sourcesFailed", r.sourcesFailed(), "newArticles", r.newArticles(),
                "newHazards", r.newHazards());
    }
}
