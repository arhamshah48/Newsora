package com.whatsnewpeeps.service;

import com.whatsnewpeeps.domain.Article;
import com.whatsnewpeeps.domain.TrendingTopic;
import com.whatsnewpeeps.geo.CountryGazetteer;
import com.whatsnewpeeps.repository.ArticleRepository;
import com.whatsnewpeeps.repository.TrendingTopicRepository;
import com.whatsnewpeeps.text.TextUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Trending topics derived solely from reporting activity: how many independent publishers and
 * distinct stories mention a subject in the last 24h, boosted when that is higher than the
 * subject's previous 48h baseline. No search volume or readership data is used or implied.
 */
@Service
public class TrendingNewsService {

    public record Topic(String topic, String category, double score, int articleCount, int publisherCount, int storyCount) {}

    private final ArticleRepository articles;
    private final TrendingTopicRepository repo;
    private final CountryGazetteer gazetteer;

    public TrendingNewsService(ArticleRepository articles, TrendingTopicRepository repo, CountryGazetteer gazetteer) {
        this.articles = articles;
        this.repo = repo;
        this.gazetteer = gazetteer;
    }

    @Transactional
    public List<Topic> recalculate() {
        Instant now = Instant.now();
        List<Article> window = articles.findByPublishedAtAfterAndArchivedFalse(now.minus(Duration.ofHours(72)));
        Instant cut = now.minus(Duration.ofHours(24));
        List<Article> recent = window.stream().filter(a -> a.publishedAt.isAfter(cut)).toList();
        List<Article> baseline = window.stream().filter(a -> !a.publishedAt.isAfter(cut)).toList();
        List<Topic> topics = compute(recent, baseline, 3, 20);
        repo.deleteAllInBatch();
        for (Topic t : topics) {
            TrendingTopic e = new TrendingTopic();
            e.topic = t.topic();
            e.category = t.category();
            e.score = t.score();
            e.articleCount = t.articleCount();
            e.publisherCount = t.publisherCount();
            e.updatedAt = now;
            repo.save(e);
        }
        return topics;
    }

    /** Topic extraction over an arbitrary article set (used for category/country pages too). */
    public List<Topic> compute(List<Article> recent, List<Article> baseline, int minPublishers, int limit) {
        Map<String, Agg> aggs = new HashMap<>();
        for (Article a : recent) {
            for (String t : topicsOf(a)) {
                Agg g = aggs.computeIfAbsent(key(t), k -> new Agg());
                g.labels.merge(t, 1, Integer::sum);
                g.articles++;
                g.publishers.add(a.publisher);
                if (a.storyClusterId != null) g.stories.add(a.storyClusterId);
                if (a.primaryCategory != null) g.categories.merge(a.primaryCategory, 1, Integer::sum);
            }
        }
        Map<String, Integer> base = new HashMap<>();
        for (Article a : baseline) for (String t : topicsOf(a)) base.merge(key(t), 1, Integer::sum);
        double baseDays = 2.0;

        List<Topic> scored = new ArrayList<>();
        for (var e : aggs.entrySet()) {
            Agg g = e.getValue();
            if (g.publishers.size() < minPublishers) continue;
            double baselineDaily = base.getOrDefault(e.getKey(), 0) / baseDays;
            double growth = Math.min(3.0, (g.articles + 1.0) / (baselineDaily + 1.0));
            double score = g.publishers.size() * 2.0 + g.stories.size() + Math.log1p(g.articles) + growth;
            String label = g.labels.entrySet().stream().max(Map.Entry.comparingByValue()).get().getKey();
            String cat = g.categories.entrySet().stream().max(Map.Entry.comparingByValue()).map(Map.Entry::getKey).orElse(null);
            scored.add(new Topic(label, cat, Math.round(score * 100) / 100.0, g.articles, g.publishers.size(), g.stories.size()));
        }
        scored.sort(Comparator.comparingDouble(Topic::score).reversed());
        List<Topic> out = new ArrayList<>();
        for (Topic t : scored) {
            String k = key(t.topic());
            boolean overlaps = out.stream().anyMatch(o -> {
                String ok = key(o.topic());
                return (" " + ok + " ").contains(" " + k + " ") || (" " + k + " ").contains(" " + ok + " ");
            });
            if (overlaps) continue;
            out.add(t);
            if (out.size() >= limit) break;
        }
        return out;
    }

    private Set<String> topicsOf(Article a) {
        Set<String> out = new LinkedHashSet<>(TextUtils.splitCsv(a.keywords));
        out.addAll(TextUtils.splitCsv(a.people));
        out.addAll(TextUtils.splitCsv(a.organizations));
        for (String iso : TextUtils.splitCsv(a.countries)) gazetteer.byIso(iso).ifPresent(c -> out.add(c.name()));
        // Drop entities that are just a country alias (e.g. "Ukrainian") - the country name covers them.
        return out.stream().filter(t -> gazetteer.isoForPhrase(t).isEmpty() || gazetteer.byIso(gazetteer.isoForPhrase(t).get())
                .map(c -> c.name().equals(t)).orElse(false)).collect(Collectors.toCollection(LinkedHashSet::new));
    }

    private static String key(String topic) {
        return TextUtils.normalizeTitle(topic);
    }

    private static final class Agg {
        final Map<String, Integer> labels = new HashMap<>();
        final Set<String> publishers = new HashSet<>();
        final Set<Long> stories = new HashSet<>();
        final Map<String, Integer> categories = new HashMap<>();
        int articles;
    }
}
