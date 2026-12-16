package com.whatsnewpeeps.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/** API response shapes. Every number here is computed from stored data - nothing is estimated or invented. */
public final class Dtos {
    private Dtos() {}

    public record ArticleDto(long id, String title, String summary, String summaryType, String url, String imageUrl,
                             String publisher, Instant publishedAt, String category, List<String> categories,
                             String country, String countryName, String region, Long storyId, int coverage,
                             String status) {}

    public record StoryDto(long id, String headline, String summary, String summaryType, Instant summaryGeneratedAt,
                           Instant firstPublishedAt, Instant lastUpdatedAt, int publisherCount, int articleCount,
                           String status, String category, String country, String countryName, String region,
                           String imageUrl, List<String> publishers, List<String> keywords, ArticleDto lead) {}

    public record TimelineEntry(ArticleDto article, boolean latest, boolean newSinceSummary) {}

    public record StoryDetailDto(StoryDto story, List<TimelineEntry> timeline, List<StoryDto> related) {}

    public record ArticleDetailDto(ArticleDto article, String description, StoryDto story, List<ArticleDto> otherCoverage,
                                   List<StoryDto> related) {}

    public record TopicDto(String topic, String category, double score, int articleCount, int publisherCount) {}

    public record TickerItem(long storyId, String headline, String publisher, Instant publishedAt, String url,
                             int publisherCount, String status) {}

    public record CountryCount(String iso2, String name, long articles, long stories) {}

    public record Overview(long significantStories, long totalStories, int countriesCovered, int publishersReporting,
                           List<StoryDto> developing, List<CountryCount> topCountries, List<ArticleDto> latest) {}

    public record HomeDto(Overview overview, List<StoryDto> topStories, Map<String, List<ArticleDto>> highlights,
                          List<TopicDto> trending, List<TickerItem> breaking) {}

    public record CategoryRef(String slug, String name, String description) {}

    public record CategoryPageDto(CategoryRef category, StoryDto featured, List<StoryDto> topStories,
                                  List<ArticleDto> latest, List<TopicDto> trending, List<CategoryRef> related) {}

    public record CountryRef(String iso2, String name, String region, double lat, double lon) {}

    public record CountryPageDto(CountryRef country, long articles24h, long stories24h, List<StoryDto> topStories,
                                 List<StoryDto> breaking, Map<String, List<ArticleDto>> sections,
                                 List<ArticleDto> international, List<ArticleDto> latest, List<TopicDto> trending) {}

    public record RegionPageDto(String slug, String name, List<CountryCount> countries, StoryDto featured,
                                List<StoryDto> topStories, List<ArticleDto> latest, List<TopicDto> trending) {}

    public record MapEventDto(long id, String title, String type, String country, double lat, double lon,
                              String precision, boolean verified, String severity, Instant time, Long storyId,
                              String sourceUrl) {}

    public record MapDataDto(List<MapEventDto> events, List<CountryCount> countries) {}

    public record ProviderStatus(long id, String name, String type, String host, boolean active, boolean healthy,
                                 Instant lastSuccessAt, Instant lastAttemptAt, String lastError, int consecutiveFailures,
                                 Instant backoffUntil, int lastItemCount) {}

    public record StatusDto(Instant lastSuccessfulUpdate, Instant lastAttempt, boolean stale, boolean aiEnabled,
                            String aiModel, long storedArticles, int providersHealthy, int providersTotal,
                            int liveClients, Instant serverTime, List<ProviderStatus> providers) {}

    public record PageDto<T>(List<T> items, int page, int size, boolean hasMore) {}

    public record SearchResultDto(List<ArticleDto> items, int page, boolean hasMore, String matchedCountry) {}
}
