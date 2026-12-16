package com.whatsnewpeeps.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/** All tunables live here and are bound from application.yml / environment variables. */
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private final Schedule schedule = new Schedule();
    private final Ingestion ingestion = new Ingestion();
    private final Ai ai = new Ai();
    private final Ranking ranking = new Ranking();
    private final Security security = new Security();
    private final Providers providers = new Providers();

    public Schedule getSchedule() { return schedule; }
    public Ingestion getIngestion() { return ingestion; }
    public Ai getAi() { return ai; }
    public Ranking getRanking() { return ranking; }
    public Security getSecurity() { return security; }
    public Providers getProviders() { return providers; }

    public static class Schedule {
        /** Master switch for all background jobs. */
        private boolean enabled = true;
        private long highPriorityMs = 180_000;
        private long generalMs = 600_000;
        private long trendingMs = 1_800_000;
        private long maintenanceMs = 900_000;
        private String archivalCron = "0 30 3 * * *";
        public boolean isEnabled() { return enabled; }
        public void setEnabled(boolean enabled) { this.enabled = enabled; }
        public long getHighPriorityMs() { return highPriorityMs; }
        public void setHighPriorityMs(long v) { this.highPriorityMs = v; }
        public long getGeneralMs() { return generalMs; }
        public void setGeneralMs(long v) { this.generalMs = v; }
        public long getTrendingMs() { return trendingMs; }
        public void setTrendingMs(long v) { this.trendingMs = v; }
        public long getMaintenanceMs() { return maintenanceMs; }
        public void setMaintenanceMs(long v) { this.maintenanceMs = v; }
        public String getArchivalCron() { return archivalCron; }
        public void setArchivalCron(String v) { this.archivalCron = v; }
    }

    public static class Ingestion {
        private int fetchThreads = 6;
        private int connectTimeoutMs = 8_000;
        private int readTimeoutMs = 20_000;
        private int maxResponseBytes = 5_000_000;
        private int maxRetries = 3;
        private int maxItemsPerFeed = 60;
        /** Ignore items older than this when ingesting. */
        private int maxItemAgeHours = 72;
        private int archiveAfterDays = 7;
        private int deleteAfterDays = 60;
        private String userAgent = "WhatsNewPeepsBot/1.0 (+news aggregator; respects robots and feed terms)";
        public int getFetchThreads() { return fetchThreads; }
        public void setFetchThreads(int v) { this.fetchThreads = v; }
        public int getConnectTimeoutMs() { return connectTimeoutMs; }
        public void setConnectTimeoutMs(int v) { this.connectTimeoutMs = v; }
        public int getReadTimeoutMs() { return readTimeoutMs; }
        public void setReadTimeoutMs(int v) { this.readTimeoutMs = v; }
        public int getMaxResponseBytes() { return maxResponseBytes; }
        public void setMaxResponseBytes(int v) { this.maxResponseBytes = v; }
        public int getMaxRetries() { return maxRetries; }
        public void setMaxRetries(int v) { this.maxRetries = v; }
        public int getMaxItemsPerFeed() { return maxItemsPerFeed; }
        public void setMaxItemsPerFeed(int v) { this.maxItemsPerFeed = v; }
        public int getMaxItemAgeHours() { return maxItemAgeHours; }
        public void setMaxItemAgeHours(int v) { this.maxItemAgeHours = v; }
        public int getArchiveAfterDays() { return archiveAfterDays; }
        public void setArchiveAfterDays(int v) { this.archiveAfterDays = v; }
        public int getDeleteAfterDays() { return deleteAfterDays; }
        public void setDeleteAfterDays(int v) { this.deleteAfterDays = v; }
        public String getUserAgent() { return userAgent; }
        public void setUserAgent(String v) { this.userAgent = v; }
    }

    public static class Ai {
        /** Anthropic API key. When blank, AI features fall back to clearly-labelled extractive processing. */
        private String apiKey = "";
        private String model = "claude-opus-5-5";
        private String baseUrl = "https://api.anthropic.com";
        private int maxClusterSummariesPerRun = 40;
        private int maxSameEventChecksPerRun = 40;
        private int timeoutMs = 30_000;
        public boolean isEnabled() { return apiKey != null && !apiKey.isBlank(); }
        public String getApiKey() { return apiKey; }
        public void setApiKey(String v) { this.apiKey = v; }
        public String getModel() { return model; }
        public void setModel(String v) { this.model = v; }
        public String getBaseUrl() { return baseUrl; }
        public void setBaseUrl(String v) { this.baseUrl = v; }
        public int getMaxClusterSummariesPerRun() { return maxClusterSummariesPerRun; }
        public void setMaxClusterSummariesPerRun(int v) { this.maxClusterSummariesPerRun = v; }
        public int getMaxSameEventChecksPerRun() { return maxSameEventChecksPerRun; }
        public void setMaxSameEventChecksPerRun(int v) { this.maxSameEventChecksPerRun = v; }
        public int getTimeoutMs() { return timeoutMs; }
        public void setTimeoutMs(int v) { this.timeoutMs = v; }
    }

    public static class Ranking {
        /** Minimum distinct publishers in the breaking window for a story to be flagged as breaking. */
        private int breakingMinPublishers = 3;
        private int breakingWindowHours = 3;
        private int breakingMaxAgeHours = 6;
        private double clusterThreshold = 0.42;
        private double clusterBorderline = 0.30;
        private int clusterWindowHours = 48;
        public int getBreakingMinPublishers() { return breakingMinPublishers; }
        public void setBreakingMinPublishers(int v) { this.breakingMinPublishers = v; }
        public int getBreakingWindowHours() { return breakingWindowHours; }
        public void setBreakingWindowHours(int v) { this.breakingWindowHours = v; }
        public int getBreakingMaxAgeHours() { return breakingMaxAgeHours; }
        public void setBreakingMaxAgeHours(int v) { this.breakingMaxAgeHours = v; }
        public double getClusterThreshold() { return clusterThreshold; }
        public void setClusterThreshold(double v) { this.clusterThreshold = v; }
        public double getClusterBorderline() { return clusterBorderline; }
        public void setClusterBorderline(double v) { this.clusterBorderline = v; }
        public int getClusterWindowHours() { return clusterWindowHours; }
        public void setClusterWindowHours(int v) { this.clusterWindowHours = v; }
    }

    public static class Security {
        /** Token for /api/admin endpoints. Admin API is disabled when blank. */
        private String adminToken = "";
        private List<String> allowedOrigins = List.of("http://localhost:3000");
        private int requestsPerMinute = 240;
        public String getAdminToken() { return adminToken; }
        public void setAdminToken(String v) { this.adminToken = v; }
        public List<String> getAllowedOrigins() { return allowedOrigins; }
        public void setAllowedOrigins(List<String> v) { this.allowedOrigins = v; }
        public int getRequestsPerMinute() { return requestsPerMinute; }
        public void setRequestsPerMinute(int v) { this.requestsPerMinute = v; }
    }

    public static class Providers {
        private String newsApiKey = "";
        /** Comma-separated NewsAPI top-headline country codes to poll when a key is configured. */
        private String newsApiCountries = "us,gb,ca,in,au";
        public String getNewsApiKey() { return newsApiKey; }
        public void setNewsApiKey(String v) { this.newsApiKey = v; }
        public String getNewsApiCountries() { return newsApiCountries; }
        public void setNewsApiCountries(String v) { this.newsApiCountries = v; }
    }
}
