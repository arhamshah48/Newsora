package com.whatsnewpeeps.service;

import com.whatsnewpeeps.domain.Article;
import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.domain.StoryCluster;
import com.whatsnewpeeps.geo.Country;
import com.whatsnewpeeps.geo.CountryGazetteer;
import com.whatsnewpeeps.repository.ArticleRepository;
import com.whatsnewpeeps.repository.NewsSourceRepository;
import com.whatsnewpeeps.repository.StoryClusterRepository;
import com.whatsnewpeeps.text.TextUtils;
import com.whatsnewpeeps.web.dto.Dtos.*;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Batch conversion of entities to DTOs (avoids N+1 queries). */
@Component
public class DtoMapper {

    private final ArticleRepository articles;
    private final StoryClusterRepository clusters;
    private final NewsSourceRepository sources;
    private final CountryGazetteer gazetteer;

    public DtoMapper(ArticleRepository articles, StoryClusterRepository clusters, NewsSourceRepository sources,
                     CountryGazetteer gazetteer) {
        this.articles = articles;
        this.clusters = clusters;
        this.sources = sources;
        this.gazetteer = gazetteer;
    }

    public String countryName(String iso) {
        return gazetteer.byIso(iso).map(Country::name).orElse(null);
    }

    public List<ArticleDto> articles(List<Article> list) {
        if (list.isEmpty()) return List.of();
        List<Long> ids = list.stream().map(a -> a.id).toList();
        Map<Long, List<String>> cats = new HashMap<>();
        articles.categorySlugsFor(ids).forEach(r -> cats.computeIfAbsent(r.getArticleId(), k -> new ArrayList<>()).add(r.getSlug()));
        Set<Long> clusterIds = list.stream().map(a -> a.storyClusterId).filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, StoryCluster> cl = clusters.findAllById(clusterIds).stream().collect(Collectors.toMap(c -> c.id, c -> c));
        return list.stream().map(a -> article(a, cats.getOrDefault(a.id, List.of()), cl.get(a.storyClusterId))).toList();
    }

    public ArticleDto article(Article a, List<String> cats, StoryCluster c) {
        boolean ai = c != null && "AI".equals(c.summaryType) && c.summary != null;
        String summary = ai ? c.summary : a.summary;
        String type = ai ? "AI" : (a.summary != null ? "EXCERPT" : null);
        return new ArticleDto(a.id, a.title, summary, type, a.originalUrl, a.imageUrl, a.publisher, a.publishedAt,
                a.primaryCategory, cats, a.country, countryName(a.country), a.region, a.storyClusterId,
                c == null ? 1 : c.publisherCount, c == null ? "NORMAL" : c.status);
    }

    public List<StoryDto> stories(List<StoryCluster> list) {
        if (list.isEmpty()) return List.of();
        List<Long> ids = list.stream().map(c -> c.id).toList();
        Map<Long, List<Article>> members = articles.findByStoryClusterIdIn(ids).stream()
                .collect(Collectors.groupingBy(a -> a.storyClusterId));
        Map<Long, Double> cred = sources.findAll().stream().collect(Collectors.toMap(s -> s.id, s -> s.credibilityWeight));
        Map<Long, StoryCluster> byId = list.stream().collect(Collectors.toMap(c -> c.id, Function.identity(), (x, y) -> x, java.util.LinkedHashMap::new));
        List<Article> leads = new ArrayList<>();
        Map<Long, Article> leadByCluster = new HashMap<>();
        list = new ArrayList<>(byId.values());
        for (StoryCluster c : list) {
            List<Article> m = new ArrayList<>(members.getOrDefault(c.id, List.of()));
            if (m.isEmpty()) continue;
            m.sort(Comparator.comparing(a -> a.publishedAt));
            Article lead = StoryClusteringService.leadArticle(m, cred);
            leadByCluster.put(c.id, lead);
            leads.add(lead);
        }
        Map<Long, ArticleDto> leadDtos = articles(leads).stream().collect(Collectors.toMap(ArticleDto::id, Function.identity(), (x, y) -> x));
        List<StoryDto> out = new ArrayList<>();
        for (StoryCluster c : list) {
            List<Article> m = members.getOrDefault(c.id, List.of());
            if (m.isEmpty()) continue;
            Article lead = leadByCluster.get(c.id);
            String image = lead.imageUrl != null ? lead.imageUrl : m.stream()
                    .sorted(Comparator.comparing((Article a) -> a.publishedAt).reversed())
                    .map(a -> a.imageUrl).filter(Objects::nonNull).findFirst().orElse(null);
            List<String> publishers = m.stream().sorted(Comparator.comparing(a -> a.publishedAt))
                    .map(a -> a.publisher).distinct().toList();
            out.add(new StoryDto(c.id, c.primaryHeadline, c.summary, c.summary == null ? null : c.summaryType,
                    c.summaryGeneratedAt, c.firstPublishedAt, c.lastUpdatedAt, c.publisherCount, c.articleCount,
                    c.status, c.primaryCategory, c.country, countryName(c.country), c.region, image, publishers,
                    TextUtils.splitCsv(c.keywords).stream().limit(6).toList(), leadDtos.get(lead.id)));
        }
        return out;
    }

    public Map<Long, NewsSource> sourceMap() {
        return sources.findAll().stream().collect(Collectors.toMap(s -> s.id, s -> s));
    }
}
