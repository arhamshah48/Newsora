// Mirrors the backend DTOs (backend/src/main/java/com/whatsnewpeeps/web/dto/Dtos.java).

export type SummaryType = "AI" | "EXCERPT" | null;
export type StoryStatus = "NORMAL" | "DEVELOPING" | "BREAKING";

export interface Article {
  id: number;
  title: string;
  summary: string | null;
  summaryType: SummaryType;
  url: string;
  imageUrl: string | null;
  publisher: string;
  publishedAt: string;
  category: string | null;
  categories: string[];
  country: string | null;
  countryName: string | null;
  region: string | null;
  storyId: number | null;
  coverage: number;
  status: StoryStatus;
}

export interface Story {
  id: number;
  headline: string;
  summary: string | null;
  summaryType: SummaryType;
  summaryGeneratedAt: string | null;
  firstPublishedAt: string;
  lastUpdatedAt: string;
  publisherCount: number;
  articleCount: number;
  status: StoryStatus;
  category: string | null;
  country: string | null;
  countryName: string | null;
  region: string | null;
  imageUrl: string | null;
  publishers: string[];
  keywords: string[];
  lead: Article | null;
}

export interface TimelineEntry { article: Article; latest: boolean; newSinceSummary: boolean }
export interface StoryDetail { story: Story; timeline: TimelineEntry[]; related: Story[] }
export interface ArticleDetail { article: Article; description: string | null; story: Story | null; otherCoverage: Article[]; related: Story[] }
export interface Topic { topic: string; category: string | null; score: number; articleCount: number; publisherCount: number }
export interface TickerItem { storyId: number; headline: string; publisher: string | null; publishedAt: string; url: string | null; publisherCount: number; status: StoryStatus }
export interface CountryCount { iso2: string; name: string | null; articles: number; stories: number }

export interface Overview {
  significantStories: number;
  totalStories: number;
  countriesCovered: number;
  publishersReporting: number;
  developing: Story[];
  topCountries: CountryCount[];
  latest: Article[];
}

export interface Home { overview: Overview; topStories: Story[]; highlights: Record<string, Article[]>; trending: Topic[]; breaking: TickerItem[] }
export interface CategoryRef { slug: string; name: string; description: string }
export interface CategoryPage { category: CategoryRef; featured: Story | null; topStories: Story[]; latest: Article[]; trending: Topic[]; related: CategoryRef[] }
export interface CountryRef { iso2: string; name: string; region: string | null; lat: number; lon: number }
export interface CountryPage {
  country: CountryRef; articles24h: number; stories24h: number; topStories: Story[]; breaking: Story[];
  sections: Record<string, Article[]>; international: Article[]; latest: Article[]; trending: Topic[];
}
export interface RegionPage { slug: string; name: string; countries: CountryCount[]; featured: Story | null; topStories: Story[]; latest: Article[]; trending: Topic[] }

export type MapEventType = "MAJOR" | "BREAKING" | "DISASTER" | "WEATHER" | "ECONOMIC" | "CYBER";
export interface MapEvent {
  id: number; title: string; type: MapEventType; country: string | null; lat: number; lon: number;
  precision: "EXACT" | "COUNTRY"; verified: boolean; severity: string | null; time: string | null;
  storyId: number | null; sourceUrl: string | null;
}
export interface MapData { events: MapEvent[]; countries: CountryCount[] }

export interface ProviderStatus {
  id: number; name: string; type: string; host: string | null; active: boolean; healthy: boolean;
  lastSuccessAt: string | null; lastAttemptAt: string | null; lastError: string | null;
  consecutiveFailures: number; backoffUntil: string | null; lastItemCount: number;
}
export interface Status {
  lastSuccessfulUpdate: string | null; lastAttempt: string | null; stale: boolean; aiEnabled: boolean;
  aiModel: string | null; storedArticles: number; providersHealthy: number; providersTotal: number;
  liveClients: number; serverTime: string; providers: ProviderStatus[];
}
export interface Page<T> { items: T[]; page: number; size: number; hasMore: boolean }
export interface SearchResult { items: Article[]; page: number; hasMore: boolean; matchedCountry: string | null }
