package com.whatsnewpeeps.web;

import com.whatsnewpeeps.service.NewsQueryService;
import com.whatsnewpeeps.service.SearchService;
import com.whatsnewpeeps.web.dto.Dtos.*;
import jakarta.validation.constraints.Pattern;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api")
@Validated
public class NewsController {

    private static final String SLUG = "^[a-z-]{2,40}$";

    private final NewsQueryService query;
    private final SearchService search;

    public NewsController(NewsQueryService query, SearchService search) {
        this.query = query;
        this.search = search;
    }

    private static <T> ResponseEntity<T> ok(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(20, TimeUnit.SECONDS).cachePublic()).body(body);
    }

    @GetMapping("/home")
    public ResponseEntity<HomeDto> home() { return ok(query.home()); }

    @GetMapping("/breaking")
    public ResponseEntity<List<TickerItem>> breaking() { return ok(query.breakingTicker()); }

    @GetMapping("/stories/developing")
    public ResponseEntity<List<StoryDto>> developing() { return ok(query.breakingAndDeveloping()); }

    @GetMapping("/stories/top")
    public ResponseEntity<PageDto<StoryDto>> top(@RequestParam(defaultValue = "0") int page,
                                                 @RequestParam(defaultValue = "20") int size) {
        return ok(query.topStories(page, size));
    }

    @GetMapping("/stories/{id}")
    public ResponseEntity<StoryDetailDto> story(@PathVariable long id) { return ok(query.story(id)); }

    @GetMapping("/articles")
    public ResponseEntity<PageDto<ArticleDto>> articles(
            @RequestParam(defaultValue = "latest") @Pattern(regexp = "latest|important|trending") String sort,
            @RequestParam(required = false) @Pattern(regexp = SLUG) String category,
            @RequestParam(required = false) @Pattern(regexp = "^[A-Za-z]{2}$") String country,
            @RequestParam(required = false) @Pattern(regexp = SLUG) String region,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ok(query.feed(sort, category, country, region, page, size));
    }

    @GetMapping("/articles/{id}")
    public ResponseEntity<ArticleDetailDto> article(@PathVariable long id) { return ok(query.article(id)); }

    @GetMapping("/trending")
    public ResponseEntity<List<TopicDto>> trending(@RequestParam(defaultValue = "20") int limit) {
        return ok(query.trendingTopics(Math.max(1, Math.min(limit, 20))));
    }

    @GetMapping("/categories")
    public ResponseEntity<List<CategoryRef>> categories() { return ok(query.categories()); }

    @GetMapping("/categories/{slug}")
    public ResponseEntity<CategoryPageDto> category(@PathVariable @Pattern(regexp = SLUG) String slug) {
        return ok(query.category(slug));
    }

    @GetMapping("/countries")
    public ResponseEntity<List<CountryRef>> countries() { return ok(query.countries()); }

    @GetMapping("/countries/{iso2}")
    public ResponseEntity<CountryPageDto> country(@PathVariable @Pattern(regexp = "^[A-Za-z]{2}$") String iso2) {
        return ok(query.country(iso2.toUpperCase()));
    }

    @GetMapping("/regions/{slug}")
    public ResponseEntity<RegionPageDto> region(@PathVariable @Pattern(regexp = SLUG) String slug) {
        return ok(query.region(slug));
    }

    @GetMapping("/map")
    public ResponseEntity<MapDataDto> map() { return ok(query.map()); }

    @GetMapping("/publishers")
    public ResponseEntity<List<String>> publishers() { return ok(query.publishers()); }

    @GetMapping("/search")
    public ResponseEntity<SearchResultDto> search(
            @RequestParam(defaultValue = "") String q,
            @RequestParam(required = false) @Pattern(regexp = SLUG) String category,
            @RequestParam(required = false) @Pattern(regexp = "^[A-Za-z]{2}$") String country,
            @RequestParam(required = false) String publisher,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "relevance") @Pattern(regexp = "relevance|latest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        if (publisher != null && publisher.length() > 120) throw new IllegalArgumentException("publisher");
        Instant f = from == null ? null : from.atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant t = to == null ? null : to.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        return ResponseEntity.ok(search.search(new SearchService.Query(q, category, country, publisher, f, t, sort, page, size)));
    }
}
