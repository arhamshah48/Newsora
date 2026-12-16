/** Server-only configuration from environment variables. Never import this from client components. */
const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

export const config = {
  databaseUrl: process.env.DATABASE_URL ?? "",
  cronSecret: process.env.CRON_SECRET ?? "",
  adminToken: process.env.ADMIN_TOKEN ?? "",
  schedule: {
    highPriorityMs: num(process.env.HIGH_PRIORITY_INTERVAL_MS, 180_000),
    generalMs: num(process.env.GENERAL_INTERVAL_MS, 720_000),
    trendingMs: num(process.env.TRENDING_INTERVAL_MS, 1_800_000),
    archivalMs: 24 * 3600_000,
  },
  ingestion: {
    maxRetries: 2,
    timeoutMs: 12_000,
    maxResponseBytes: 5_000_000,
    maxItemsPerFeed: 60,
    maxItemAgeHours: 72,
    concurrency: 8,
    archiveAfterDays: num(process.env.ARCHIVE_AFTER_DAYS, 7),
    deleteAfterDays: num(process.env.DELETE_AFTER_DAYS, 60),
    userAgent: "WhatsNewPeepsBot/1.0 (+news aggregator; respects robots and feed terms)",
  },
  ai: {
    apiKey: process.env.ANTHROPIC_API_KEY ?? "",
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    maxSummariesPerRun: num(process.env.AI_MAX_SUMMARIES_PER_RUN, 15),
    maxSameEventChecksPerRun: num(process.env.AI_MAX_SAME_EVENT_CHECKS_PER_RUN, 20),
    get enabled() { return this.apiKey.trim().length > 0; },
  },
  ranking: {
    breakingMinPublishers: num(process.env.BREAKING_MIN_PUBLISHERS, 3),
    breakingWindowHours: 3,
    breakingMaxAgeHours: 6,
    clusterThreshold: 0.42,
    clusterBorderline: 0.3,
    clusterWindowHours: 48,
  },
  providers: {
    newsApiKey: process.env.NEWSAPI_KEY ?? "",
    // Ontario 511 developer key (free, from 511on.ca). Server-only: appended to the request at fetch time, never stored.
    ontario511Key: (process.env.ONTARIO_511_KEY ?? "").trim(),
    newsApiCountries: (process.env.NEWSAPI_COUNTRIES ?? "us,gb,ca,in,au").split(",").map((s) => s.trim()).filter(Boolean),
  },
  rateLimitPerMinute: num(process.env.RATE_LIMIT_PER_MINUTE, 240),
};
