package com.whatsnewpeeps.service;

import com.whatsnewpeeps.domain.Article;
import com.whatsnewpeeps.domain.Category;
import com.whatsnewpeeps.domain.MapEvent;
import com.whatsnewpeeps.domain.StoryCluster;
import com.whatsnewpeeps.geo.Country;
import com.whatsnewpeeps.geo.CountryGazetteer;
import com.whatsnewpeeps.repository.*;
import com.whatsnewpeeps.text.TextUtils;
import com.whatsnewpeeps.web.NotFoundException;
import com.whatsnewpeeps.web.dto.Dtos.*;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/** Read side: assembles pages from stored, processed data. */
@Service
public class NewsQueryService {

    public static final List<String> HOME_SECTIONS = List.of("world", "politics", "business", "technology",
            "cybersecurity", "sports", "science", "entertainment", "environment");

    private final ArticleRepository articles;
    private final StoryClusterRepository clusters;
    private final CategoryRepository categories;
    private final TrendingTopicRepository trendingRepo;
    private final MapEventRepository mapEvents;
    private final TrendingNewsService trending;
    private final CountryGazetteer gazetteer;
    private final DtoMapper mapper;

    public NewsQueryService(ArticleRepository articles, StoryClusterRepository clusters, CategoryRepository categories,
                            TrendingTopicRepository trendingRepo, MapEventRepository mapEvents, TrendingNewsService trending,
                            CountryGazetteer gazetteer, DtoMapper mapper) {
        this.articles = articles;
        this.clusters = clusters;
        this.categories = categories;
        this.trendingRepo = trendingRepo;
        this.mapEvents = mapEvents;
        this.trending = trending;
        this.gazetteer = gazetteer;
        this.mapper = mapper;
    }

    private static Instant hoursAgo(long h) { return Instant.now().minus(Duration.ofHours(h)); }

    private static String pgArray(Collection<String> isos) {
        return isos == null || isos.isEmpty() ? null : "{" + String.join(",", isos) + "}";
    }

    // ---------------------------------------------------------------- home

    @Cacheable("home")
    public HomeDto home() {
        List<StoryCluster> pool = clusters.topSince(hoursAgo(24), PageRequest.of(0, 60));
        if (pool.size() < 8) pool = clusters.topSince(hoursAgo(72), PageRequest.of(0, 60));
        List<StoryDto> top = mapper.stories(diversify(pool, 8));
        Set<Long> shown = top.stream().map(StoryDto::id).collect(Collectors.toSet());

        Map<String, List<ArticleDto>> highlights = new LinkedHashMap<>();
        for (String slug : HOME_SECTIONS) {
            List<Article> list = articles.important(slug, null, hoursAgo(36), 0, 30);
            if (list.size() < 4) list = articles.latest(slug, null, 0, 30);
            highlights.put(slug, mapper.articles(onePerStory(list, shown, 4)));
        }
        return new HomeDto(overview(), top, highlights, trendingTopics(10), breakingTicker());
    }

    private Overview overview() {
        Instant since = hoursAgo(24);
        var activity = articles.countryActivity(since);
        List<CountryCount> topCountries = activity.stream()
                .sorted(Comparator.comparingLong(ArticleRepository.CountryActivityRow::getStories).reversed())
                .limit(6).map(r -> new CountryCount(r.getIso2(), mapper.countryName(r.getIso2()), r.getArticles(), r.getStories()))
                .toList();
        return new Overview(
                clusters.countSignificantSince(since, 2),
                clusters.countByLastUpdatedAtAfter(since),
                activity.size(),
                (int) articles.countPublishersSince(since),
                mapper.stories(clusters.developing(since, PageRequest.of(0, 5))),
                topCountries,
                mapper.articles(articles.latest(null, null, 0, 6)));
    }

    /** Top stories with at most 3 per category and 3 per country, so one topic cannot dominate. */
    static List<StoryCluster> diversify(List<StoryCluster> pool, int n) {
        List<StoryCluster> out = new ArrayList<>();
        Map<String, Integer> perCat = new HashMap<>(), perCountry = new HashMap<>();
        for (StoryCluster c : pool) {
            String cat = Objects.toString(c.primaryCategory, "");
            String cc = Objects.toString(c.country, "");
            if (perCat.getOrDefault(cat, 0) >= 3 || (!cc.isEmpty() && perCountry.getOrDefault(cc, 0) >= 3)) continue;
            out.add(c);
            perCat.merge(cat, 1, Integer::sum);
            if (!cc.isEmpty()) perCountry.merge(cc, 1, Integer::sum);
            if (out.size() >= n) break;
        }
        for (StoryCluster c : pool) { if (out.size() >= n) break; if (!out.contains(c)) out.add(c); }
        return out;
    }

    /** One article per story, preferring stories not already shown in Top Stories; backfills if the section would be thin. */
    static List<Article> onePerStory(List<Article> list, Set<Long> preferNot, int n) {
        List<Article> out = new ArrayList<>();
        Set<Long> seen = new HashSet<>();
        for (Article a : list) {
            if (a.storyClusterId != null && (preferNot.contains(a.storyClusterId) || !seen.add(a.storyClusterId))) continue;
            out.add(a);
            if (out.size() >= n) return out;
        }
        for (Article a : list) {
            if (out.size() >= n) break;
            if (a.storyClusterId != null && preferNot.contains(a.storyClusterId) && seen.add(a.storyClusterId)) out.add(a);
        }
        return out;
    }

    public List<TickerItem> breakingTicker() {
        List<StoryDto> stories = mapper.stories(clusters.breaking(PageRequest.of(0, 10)));
        return stories.stream().map(s -> new TickerItem(s.id(), s.headline(),
                s.lead() == null ? null : s.lead().publisher(), s.lastUpdatedAt(),
                s.lead() == null ? null : s.lead().url(), s.publisherCount(), s.status())).toList();
    }

    @Cacheable("trending")
    public List<TopicDto> trendingTopics(int limit) {
        var stored = trendingRepo.findAllByOrderByScoreDesc();
        if (!stored.isEmpty()) {
            return stored.stream().limit(limit).map(t -> new TopicDto(t.topic, t.category, t.score, t.articleCount, t.publisherCount)).toList();
        }
        // Before the first scheduled recalculation, compute from current data rather than show nothing.
        List<Article> recent = articles.findByPublishedAtAfterAndArchivedFalse(hoursAgo(24));
        return toTopicDtos(trending.compute(recent, List.of(), 3, limit));
    }

    private static List<TopicDto> toTopicDtos(List<TrendingNewsService.Topic> topics) {
        return topics.stream().map(t -> new TopicDto(t.topic(), t.category(), t.score(), t.articleCount(), t.publisherCount())).toList();
    }

    // ---------------------------------------------------------------- feeds

    public PageDto<ArticleDto> feed(String sort, String category, String country, String region, int page, int size) {
        size = Math.max(1, Math.min(size, 50));
        page = Math.max(0, Math.min(page, 200));
        List<String> isos = null;
        if (country != null) isos = List.of(country.toUpperCase(Locale.ROOT));
        else if (region != null) isos = gazetteer.countriesInRegion(region);
        String arr = pgArray(isos);
        int off = page * size;
        List<Article> list = switch (sort == null ? "latest" : sort) {
            case "important" -> articles.important(category, arr, hoursAgo(48), off, size + 1);
            case "trending" -> articles.trending(category, arr, hoursAgo(12), off, size + 1);
            default -> articles.latest(category, arr, off, size + 1);
        };
        boolean more = list.size() > size;
        return new PageDto<>(mapper.articles(list.stream().limit(size).toList()), page, size, more);
    }

    public PageDto<StoryDto> topStories(int page, int size) {
        size = Math.max(1, Math.min(size, 50));
        List<StoryCluster> list = clusters.topSince(hoursAgo(36), PageRequest.of(page, size + 1));
        return new PageDto<>(mapper.stories(list.stream().limit(size).toList()), page, size, list.size() > size);
    }

    public List<StoryDto> breakingAndDeveloping() {
        List<StoryCluster> list = new ArrayList<>(clusters.breaking(PageRequest.of(0, 20)));
        Set<Long> seen = new HashSet<>();
        list.forEach(c -> seen.add(c.id));
        for (StoryCluster c : clusters.developing(hoursAgo(24), PageRequest.of(0, 30))) if (seen.add(c.id)) list.add(c);
        return mapper.stories(list);
    }

    // ---------------------------------------------------------------- story / article detail

    public StoryDetailDto story(long id) {
        StoryCluster c = clusters.findById(id).orElseThrow(() -> new NotFoundException("Story not found"));
        StoryDto story = mapper.stories(List.of(c)).stream().findFirst().orElseThrow(() -> new NotFoundException("Story not found"));
        List<Article> members = articles.findByStoryClusterIdOrderByPublishedAtAsc(id);
        List<ArticleDto> dtos = mapper.articles(members);
        List<TimelineEntry> timeline = new ArrayList<>();
        for (int i = 0; i < dtos.size(); i++) {
            ArticleDto d = dtos.get(i);
            boolean newSince = "AI".equals(c.summaryType) && c.summaryGeneratedAt != null && d.publishedAt().isAfter(c.summaryGeneratedAt);
            timeline.add(new TimelineEntry(d, i == dtos.size() - 1 && dtos.size() > 1, newSince));
        }
        return new StoryDetailDto(story, timeline, related(c));
    }

    public ArticleDetailDto article(long id) {
        Article a = articles.findById(id).orElseThrow(() -> new NotFoundException("Article not found"));
        ArticleDto dto = mapper.articles(List.of(a)).get(0);
        StoryDto story = null;
        List<ArticleDto> others = List.of();
        List<StoryDto> related = List.of();
        if (a.storyClusterId != null) {
            var c = clusters.findById(a.storyClusterId).orElse(null);
            if (c != null) {
                story = mapper.stories(List.of(c)).stream().findFirst().orElse(null);
                others = mapper.articles(articles.findByStoryClusterIdOrderByPublishedAtAsc(c.id).stream()
                        .filter(x -> !x.id.equals(a.id)).toList());
                related = related(c);
            }
        }
        return new ArticleDetailDto(dto, a.description, story, others, related);
    }

    private List<StoryDto> related(StoryCluster c) {
        Set<String> kw = TextUtils.splitCsv(c.keywords).stream().map(s -> s.toLowerCase(Locale.ROOT)).collect(Collectors.toSet());
        List<StoryCluster> pool = new ArrayList<>();
        if (c.country != null) pool.addAll(clusters.topByCountries(pgArray(List.of(c.country)), hoursAgo(96), 25));
        if (c.primaryCategory != null) pool.addAll(clusters.topByCategory(c.primaryCategory, hoursAgo(72), 25));
        LinkedHashMap<Long, StoryCluster> uniq = new LinkedHashMap<>();
        pool.stream().filter(x -> !x.id.equals(c.id)).forEach(x -> uniq.putIfAbsent(x.id, x));
        List<StoryCluster> ranked = uniq.values().stream().sorted(Comparator.comparingDouble((StoryCluster x) -> {
            long shared = TextUtils.splitCsv(x.keywords).stream().filter(k -> kw.contains(k.toLowerCase(Locale.ROOT))).count();
            double sameCountry = Objects.equals(x.country, c.country) ? 1 : 0;
            double sameCat = Objects.equals(x.primaryCategory, c.primaryCategory) ? 0.5 : 0;
            return -(shared * 2 + sameCountry + sameCat + x.importanceScore * 0.05);
        })).limit(4).toList();
        return mapper.stories(ranked);
    }

    // ---------------------------------------------------------------- categories, countries, regions

    public List<CategoryRef> categories() {
        return categories.findAllByOrderBySortOrderAsc().stream().map(c -> new CategoryRef(c.slug, c.name, c.description)).toList();
    }

    @Cacheable("category")
    public CategoryPageDto category(String slug) {
        Category cat = categories.findBySlug(slug).orElseThrow(() -> new NotFoundException("Unknown category"));
        List<StoryDto> top = mapper.stories(clusters.topByCategory(slug, hoursAgo(48), 13));
        if (top.isEmpty()) top = mapper.stories(clusters.topByCategory(slug, hoursAgo(24 * 7), 13));
        StoryDto featured = top.isEmpty() ? null : top.get(0);
        List<Article> recent = articles.important(slug, null, hoursAgo(48), 0, 300);
        Map<String, Category> bySlug = categories.findAll().stream().collect(Collectors.toMap(c -> c.slug, c -> c));
        List<CategoryRef> related = articles.relatedCategories(slug, hoursAgo(24 * 7)).stream()
                .map(bySlug::get).filter(Objects::nonNull).map(c -> new CategoryRef(c.slug, c.name, c.description)).toList();
        return new CategoryPageDto(new CategoryRef(cat.slug, cat.name, cat.description), featured,
                top.size() > 1 ? top.subList(1, top.size()) : List.of(),
                mapper.articles(articles.latest(slug, null, 0, 20)),
                toTopicDtos(trending.compute(recent, List.of(), 2, 8)), related);
    }

    @Cacheable("country")
    public CountryPageDto country(String iso2) {
        Country c = gazetteer.byIso(iso2).orElseThrow(() -> new NotFoundException("Unknown country"));
        String arr = pgArray(List.of(c.iso2()));
        List<StoryCluster> topClusters = clusters.topByCountries(arr, hoursAgo(72), 12);
        List<StoryDto> top = mapper.stories(topClusters);
        List<StoryDto> breaking = top.stream().filter(s -> !"NORMAL".equals(s.status())).toList();
        Map<String, List<ArticleDto>> sections = new LinkedHashMap<>();
        for (String s : List.of("politics", "business", "technology", "sports")) {
            sections.put(s, mapper.articles(articles.important(s, arr, hoursAgo(72), 0, 4)));
        }
        var row = articles.countryActivity(hoursAgo(24)).stream().filter(r -> c.iso2().equals(r.getIso2())).findFirst();
        List<Article> recent = articles.important(null, arr, hoursAgo(72), 0, 300);
        return new CountryPageDto(new CountryRef(c.iso2(), c.name(), gazetteer.navRegionOf(c.iso2()), c.lat(), c.lon()),
                row.map(ArticleRepository.CountryActivityRow::getArticles).orElse(0L),
                row.map(ArticleRepository.CountryActivityRow::getStories).orElse(0L),
                top, breaking, sections,
                mapper.articles(articles.involvingCountry(c.iso2(), hoursAgo(72), 6)),
                mapper.articles(articles.latest(null, arr, 0, 15)),
                toTopicDtos(trending.compute(recent, List.of(), 2, 8)));
    }

    @Cacheable("region")
    public RegionPageDto region(String slug) {
        String name = CountryGazetteer.REGION_NAMES.get(slug);
        if (name == null) throw new NotFoundException("Unknown region");
        List<String> isos = gazetteer.countriesInRegion(slug);
        String arr = pgArray(isos);
        Set<String> isoSet = new HashSet<>(isos);
        List<CountryCount> countries = articles.countryActivity(hoursAgo(24)).stream()
                .filter(r -> isoSet.contains(r.getIso2()))
                .sorted(Comparator.comparingLong(ArticleRepository.CountryActivityRow::getStories).reversed())
                .map(r -> new CountryCount(r.getIso2(), mapper.countryName(r.getIso2()), r.getArticles(), r.getStories()))
                .toList();
        List<StoryDto> top = mapper.stories(clusters.topByCountries(arr, hoursAgo(48), 13));
        List<Article> recent = articles.important(null, arr, hoursAgo(48), 0, 300);
        return new RegionPageDto(slug, name, countries, top.isEmpty() ? null : top.get(0),
                top.size() > 1 ? top.subList(1, top.size()) : List.of(),
                mapper.articles(articles.latest(null, arr, 0, 20)),
                toTopicDtos(trending.compute(recent, List.of(), 2, 8)));
    }

    // ---------------------------------------------------------------- map

    @Cacheable("map")
    public MapDataDto map() {
        List<MapEventDto> events = mapEvents.findAll().stream()
                .sorted(Comparator.comparing((MapEvent e) -> e.eventTime == null ? Instant.EPOCH : e.eventTime).reversed())
                .limit(800)
                .map(e -> new MapEventDto(e.id, e.title, e.eventType, e.country, e.latitude, e.longitude, e.precision,
                        e.verified, e.severity, e.eventTime, e.clusterId, e.sourceUrl))
                .toList();
        List<CountryCount> countries = articles.countryActivity(hoursAgo(48)).stream()
                .map(r -> new CountryCount(r.getIso2(), mapper.countryName(r.getIso2()), r.getArticles(), r.getStories())).toList();
        return new MapDataDto(events, countries);
    }

    public List<CountryRef> countries() {
        return gazetteer.all().stream()
                .map(c -> new CountryRef(c.iso2(), c.name(), gazetteer.navRegionOf(c.iso2()), c.lat(), c.lon()))
                .sorted(Comparator.comparing(CountryRef::name)).toList();
    }

    public List<String> publishers() {
        return articles.publishers();
    }
}
