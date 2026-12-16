package com.whatsnewpeeps.service;

import com.whatsnewpeeps.ai.ArticleBrief;
import com.whatsnewpeeps.ai.LlmService;
import com.whatsnewpeeps.config.AppProperties;
import com.whatsnewpeeps.domain.Article;
import com.whatsnewpeeps.domain.StoryCluster;
import com.whatsnewpeeps.geo.CountryGazetteer;
import com.whatsnewpeeps.repository.ArticleRepository;
import com.whatsnewpeeps.repository.NewsSourceRepository;
import com.whatsnewpeeps.repository.StoryClusterRepository;
import com.whatsnewpeeps.text.TextUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Groups reports of the same event from different publishers into a StoryCluster.
 * Candidates come from Postgres full-text search; the decision uses term similarity with a
 * requirement for shared non-geographic terms, and (optionally) an LLM check for borderline pairs.
 */
@Service
public class StoryClusteringService {

    private static final Logger log = LoggerFactory.getLogger(StoryClusteringService.class);

    private final ArticleRepository articles;
    private final StoryClusterRepository clusters;
    private final NewsSourceRepository sources;
    private final CountryGazetteer gazetteer;
    private final LlmService llm;
    private final AppProperties props;
    private final AtomicInteger llmChecksThisRun = new AtomicInteger();

    public StoryClusteringService(ArticleRepository articles, StoryClusterRepository clusters, NewsSourceRepository sources,
                                  CountryGazetteer gazetteer, LlmService llm, AppProperties props) {
        this.articles = articles;
        this.clusters = clusters;
        this.sources = sources;
        this.gazetteer = gazetteer;
        this.llm = llm;
        this.props = props;
    }

    public void resetRunBudget() { llmChecksThisRun.set(0); }

    /** Assigns the article to an existing cluster or a new one, then refreshes that cluster's aggregates. */
    public Long assign(Article article) {
        StorySimilarity.Signature sig = StorySimilarity.signature(article.title, article.description, gazetteer.geoTokens());
        String tsquery = toTsQuery(article.title);
        Long target = null;
        if (tsquery != null) {
            Instant since = article.publishedAt.minus(Duration.ofHours(props.getRanking().getClusterWindowHours()));
            List<Article> candidates = articles.clusterCandidates(tsquery, since, article.id);
            double best = 0;
            Article bestArticle = null;
            for (Article c : candidates) {
                double s = StorySimilarity.score(sig, StorySimilarity.signature(c.title, c.description, gazetteer.geoTokens()));
                if (s > best) { best = s; bestArticle = c; }
            }
            if (bestArticle != null) {
                if (best >= props.getRanking().getClusterThreshold()) {
                    target = bestArticle.storyClusterId;
                } else if (best >= props.getRanking().getClusterBorderline() && llm.enabled()
                        && llmChecksThisRun.incrementAndGet() <= props.getAi().getMaxSameEventChecksPerRun()) {
                    Optional<Boolean> same = llm.sameEvent(brief(article), brief(bestArticle));
                    if (same.orElse(false)) target = bestArticle.storyClusterId;
                }
            }
        }
        if (target == null || clusters.findById(target).isEmpty()) {
            StoryCluster c = new StoryCluster();
            c.primaryHeadline = article.title;
            c.firstPublishedAt = article.publishedAt;
            c.lastUpdatedAt = article.publishedAt;
            c.primaryCategory = article.primaryCategory;
            c.country = article.country;
            c.region = article.region;
            c.summary = article.summary;
            c.summaryType = article.summary == null ? null : "EXCERPT";
            c = clusters.save(c);
            target = c.id;
        }
        article.storyClusterId = target;
        articles.save(article);
        refresh(target);
        return target;
    }

    /** Recomputes counts, dates, headline, dominant category/country for a cluster from its member articles. */
    public void refresh(Long clusterId) {
        StoryCluster c = clusters.findById(clusterId).orElse(null);
        if (c == null) return;
        List<Article> members = articles.findByStoryClusterIdOrderByPublishedAtAsc(clusterId);
        if (members.isEmpty()) { clusters.delete(c); return; }
        Map<Long, Double> cred = credibility(members);

        c.articleCount = members.size();
        c.publisherCount = (int) members.stream().map(a -> a.publisher).distinct().count();
        c.firstPublishedAt = members.get(0).publishedAt;
        c.lastUpdatedAt = members.get(members.size() - 1).publishedAt;

        Article lead = leadArticle(members, cred);
        c.primaryHeadline = lead.title;
        c.primaryCategory = mostCommon(members, a -> a.primaryCategory).orElse(c.primaryCategory);
        c.country = mostCommon(members, a -> a.country).orElse(null);
        c.region = c.country != null ? gazetteer.navRegionOf(c.country) : mostCommon(members, a -> a.region).orElse(null);
        if (!"AI".equals(c.summaryType)) {
            c.summary = lead.summary != null ? lead.summary
                    : members.stream().map(a -> a.summary).filter(Objects::nonNull).findFirst().orElse(null);
            c.summaryType = c.summary == null ? null : "EXCERPT";
        }
        if (c.keywords == null || !"AI".equals(c.summaryType)) {
            Map<String, Long> kw = members.stream().flatMap(a -> TextUtils.splitCsv(a.keywords).stream())
                    .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));
            c.keywords = TextUtils.joinCsv(kw.entrySet().stream().sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                    .limit(8).map(Map.Entry::getKey).toList(), 600);
        }
        clusters.save(c);
    }

    /** Most credible publisher's most recent report, so the headline reflects the latest development. */
    static Article leadArticle(List<Article> members, Map<Long, Double> cred) {
        double maxCred = members.stream().mapToDouble(a -> cred.getOrDefault(a.sourceId, 0.7)).max().orElse(0.7);
        return members.stream()
                .filter(a -> cred.getOrDefault(a.sourceId, 0.7) >= maxCred - 0.05)
                .max(Comparator.comparing((Article a) -> a.publishedAt))
                .orElse(members.get(members.size() - 1));
    }

    Map<Long, Double> credibility(List<Article> members) {
        Set<Long> ids = members.stream().map(a -> a.sourceId).collect(Collectors.toSet());
        Map<Long, Double> m = new HashMap<>();
        sources.findAllById(ids).forEach(s -> m.put(s.id, s.credibilityWeight));
        return m;
    }

    private static <T> Optional<String> mostCommon(List<T> items, Function<T, String> f) {
        return items.stream().map(f).filter(Objects::nonNull)
                .collect(Collectors.groupingBy(Function.identity(), LinkedHashMap::new, Collectors.counting()))
                .entrySet().stream().max(Map.Entry.comparingByValue()).map(Map.Entry::getKey);
    }

    /** Builds an OR tsquery from the headline's significant words; only [a-z0-9] survive so the query is always valid. */
    static String toTsQuery(String title) {
        List<String> words = new ArrayList<>();
        for (String raw : (title == null ? "" : title).toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")) {
            String w = raw.replaceAll("[^a-z0-9]", "");
            if (w.length() >= 3 && !TextUtils.STOPWORDS.contains(w) && !words.contains(w)) words.add(w);
            if (words.size() >= 10) break;
        }
        return words.size() < 2 ? null : String.join(" | ", words);
    }

    private static ArticleBrief brief(Article a) {
        return new ArticleBrief(a.publisher, a.title, a.description, a.publishedAt);
    }

    public void logStats() {
        log.debug("LLM same-event checks this run: {}", llmChecksThisRun.get());
    }
}
