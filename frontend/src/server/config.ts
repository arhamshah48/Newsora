/** Server-only configuration from environment variables. Never import this from client components. */
const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

export const config = {
  databaseUrl: process.env.DATABASE_URL ?? "",
  cronSecret: process.env.CRON_SECRET ?? "",
  adminToken: process.env.ADMIN_TOKEN ?? "",
  /** Supabase Auth for user accounts. The publishable key is meant to be public; it is still only used on the server. */
  supabaseUrl: (process.env.SUPABASE_URL ?? "").replace(/\/+$/, ""),
  supabaseKey: process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
  /** This site's public address, used in email links and the Google redirect. Falls back to the request's own origin. */
  siteUrl: (process.env.SITE_URL ?? "").replace(/\/+$/, ""),
  schedule: {
    highPriorityMs: num(process.env.HIGH_PRIORITY_INTERVAL_MS, 180_000),
    generalMs: num(process.env.GENERAL_INTERVAL_MS, 720_000),
    trendingMs: num(process.env.TRENDING_INTERVAL_MS, 7_200_000),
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
    userAgent: "NewsoraBot/1.0 (+news aggregator; respects robots and feed terms)",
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
    newsApiCountries: (process.env.NEWSAPI_COUNTRIES ?? "us,gb,ca,in,au").split(",").map((s) => s.trim()).filter(Boolean),
  },
  rateLimitPerMinute: num(process.env.RATE_LIMIT_PER_MINUTE, 240),
  /** openrouteservice key for driving routes on the live map (server only; optional). */
  orsApiKey: process.env.ORS_API_KEY ?? "",
  orsUrl: process.env.ORS_URL ?? "https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson",
  /** Route lookups one server instance may make per minute (ORS's free key allows 40 across all of them). */
  orsPerMinute: num(process.env.ORS_PER_MINUTE, 20),
};
