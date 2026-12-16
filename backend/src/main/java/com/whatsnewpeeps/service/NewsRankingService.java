package com.whatsnewpeeps.service;

import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.domain.Article;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.domain.StoryCluster;
import com.whatsnewpeeps.repository.ArticleRepository;
import com.whatsnewpeeps.repository.NewsSourceRepository;
import com.whatsnewpeeps.repository.StoryClusterRepository;
import com.whatsnewpeeps.text.TextUtils;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Importance = independent coverage + source credibility + recency + topic significance +
 * geographic breadth + severity. No popularity, click or social signals are used.
 * Also decides BREAKING / DEVELOPING status from real coverage patterns.
 */
@Service
public class NewsRankingService {

    static final Map<String, Double> CATEGORY_WEIGHT = Map.ofEntries(
            Map.entry("world", 0.8), Map.entry("politics", 0.75), Map.entry("business", 0.6), Map.entry("health", 0.55),
            Map.entry("environment", 0.55), Map.entry("science", 0.45), Map.entry("cybersecurity", 0.45),
            Map.entry("ai", 0.4), Map.entry("technology", 0.4), Map.entry("education", 0.3), Map.entry("sports", 0.25),
            Map.entry("entertainment", 0.2), Map.entry("travel", 0.15), Map.entry("lifestyle", 0.1));

    private final StoryClusterRepository clusters;
    private final ArticleRepository articles;
    private final NewsSourceRepository sources;
    private final NewsCategorizationService categorization;
    private final AppProperties props;

    public NewsRankingService(StoryClusterRepository clusters, ArticleRepository articles, NewsSourceRepository sources,
                              NewsCategorizationService categorization, AppProperties props) {
        this.clusters = clusters;
        this.articles = articles;
        this.sources = sources;
        this.categorization = categorization;
        this.props = props;
    }

    public record Inputs(int publishers, double avgCredibility, double hoursSinceUpdate, String category,
                         int countries, double severity) {}

    public static double score(Inputs in) {
        return 2.0 * Math.log1p(in.publishers())
                + 1.5 * in.avgCredibility()
                + 3.0 * Math.exp(-in.hoursSinceUpdate() / 8.0)
                + CATEGORY_WEIGHT.getOrDefault(in.category(), 0.3)
                + 0.3 * Math.min(3, in.countries())
                + 1.0 * in.severity();
    }

    /** Re-scores every cluster updated in the last 72h and its articles; updates breaking/developing status. */
    public void rerank() {
        Instant now = Instant.now();
        List<StoryCluster> recent = clusters.findByLastUpdatedAtAfter(now.minus(Duration.ofHours(72)));
        if (recent.isEmpty()) return;
        Map<Long, Double> cred = sources.findAll().stream().collect(Collectors.toMap(s -> s.id, s -> s.credibilityWeight));
        Map<Long, List<Article>> byCluster = new HashMap<>();
        List<Long> ids = recent.stream().map(c -> c.id).toList();
        for (int i = 0; i < ids.size(); i += 500) {
            articles.findByStoryClusterIdIn(ids.subList(i, Math.min(ids.size(), i + 500)))
                    .forEach(a -> byCluster.computeIfAbsent(a.storyClusterId, k -> new ArrayList<>()).add(a));
        }
        var r = props.getRanking();
        for (StoryCluster c : recent) {
            List<Article> members = byCluster.getOrDefault(c.id, List.of());
            if (members.isEmpty()) continue;
            Map<String, Double> bestCredPerPublisher = new HashMap<>();
            for (Article a : members) bestCredPerPublisher.merge(a.publisher, cred.getOrDefault(a.sourceId, 0.7), Math::max);
            double avgCred = bestCredPerPublisher.values().stream().mapToDouble(Double::doubleValue).average().orElse(0.7);
            Set<String> countries = new HashSet<>();
            double severity = 0;
            for (Article a : members) {
                countries.addAll(TextUtils.splitCsv(a.countries));
                severity = Math.max(severity, categorization.severity(a.title, a.description));
            }
            double hours = Math.max(0, Duration.between(c.lastUpdatedAt, now).toMinutes() / 60.0);
            c.importanceScore = score(new Inputs(c.publisherCount, avgCred, hours, c.primaryCategory, countries.size(), severity));

            // Breaking: several independent publishers within a short window on a fresh, consequential story.
            Instant windowStart = now.minus(Duration.ofHours(r.getBreakingWindowHours()));
            long recentPublishers = members.stream().filter(a -> a.publishedAt.isAfter(windowStart)).map(a -> a.publisher).distinct().count();
            boolean fresh = c.firstPublishedAt.isAfter(now.minus(Duration.ofHours(r.getBreakingMaxAgeHours())));
            boolean breaking = fresh && recentPublishers >= r.getBreakingMinPublishers()
                    && (severity >= 0.35 || recentPublishers >= r.getBreakingMinPublishers() + 2);
            boolean developing = c.publisherCount >= 2 && c.lastUpdatedAt.isAfter(now.minus(Duration.ofHours(12)))
                    && (c.articleCount >= 3 || c.developingHint);
            if (breaking) {
                if (!"BREAKING".equals(c.status)) c.breakingSince = now;
                c.status = "BREAKING";
            } else {
                c.status = developing ? "DEVELOPING" : "NORMAL";
                c.breakingSince = null;
            }
            clusters.save(c);

            for (Article a : members) {
                double ageH = Math.max(0, Duration.between(a.publishedAt, now).toMinutes() / 60.0);
                double s = c.importanceScore + 0.3 * cred.getOrDefault(a.sourceId, 0.7) + 0.5 * Math.exp(-ageH / 6.0);
                if (Math.abs(s - a.importanceScore) > 0.001) {
                    a.importanceScore = s;
                    articles.save(a);
                }
            }
        }
    }

    public Map<Long, NewsSource> sourceMap() {
        return sources.findAll().stream().collect(Collectors.toMap(s -> s.id, s -> s));
    }
}
