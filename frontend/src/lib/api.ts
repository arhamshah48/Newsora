import type {
  ArticleDetail, CategoryPage, CategoryRef, CountryPage, CountryRef, Home, MapData, Page, RegionPage,
  SearchResult, Status, Story, StoryDetail, TickerItem, Topic, Article, IncidentFeed, GeocodeResult,
} from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`/api${path}`, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try { const body = await res.json(); if (body?.error) msg = body.error; } catch { /* non-JSON error */ }
    throw new ApiError(res.status, msg);
  }
  return res.json() as Promise<T>;
}

function qs(params: Record<string, string | number | undefined | null>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : "";
}

/** The reader's preferred countries, or null for everywhere. */
export type Scope = string[] | null;
const list = (c: Scope) => (c && c.length ? [...c].sort().join(",") : undefined);

export const api = {
  home: (countries: Scope = null, s?: AbortSignal) => get<Home>(`/home${qs({ countries: list(countries) })}`, s),
  status: (s?: AbortSignal) => get<Status>("/status", s),
  incidents: (hours: number, s?: AbortSignal) => get<IncidentFeed>(`/incidents${qs({ hours: hours || undefined })}`, s),
  geocode: (q: string, s?: AbortSignal) => get<{ results: GeocodeResult[] }>(`/geocode${qs({ q })}`, s),
  breaking: (countries: Scope = null) => get<TickerItem[]>(`/breaking${qs({ countries: list(countries) })}`),
  developing: (countries: Scope = null) => get<Story[]>(`/stories/developing${qs({ countries: list(countries) })}`),
  topStories: (page = 0, size = 20, countries: Scope = null) => get<Page<Story>>(`/stories/top${qs({ page, size, countries: list(countries) })}`),
  story: (id: number | string) => get<StoryDetail>(`/stories/${id}`),
  article: (id: number | string) => get<ArticleDetail>(`/articles/${id}`),
  feed: ({ countries, ...p }: { sort?: string; category?: string; country?: string; region?: string; page?: number; size?: number; countries?: Scope }) =>
    get<Page<Article>>(`/articles${qs({ ...p, countries: list(countries ?? null) })}`),
  trending: (limit = 20, countries: Scope = null) => get<Topic[]>(`/trending${qs({ limit, countries: list(countries) })}`),
  categories: () => get<CategoryRef[]>("/categories"),
  category: (slug: string) => get<CategoryPage>(`/categories/${encodeURIComponent(slug)}`),
  countries: () => get<CountryRef[]>("/countries"),
  country: (iso: string) => get<CountryPage>(`/countries/${encodeURIComponent(iso)}`),
  region: (slug: string) => get<RegionPage>(`/regions/${encodeURIComponent(slug)}`),
  map: () => get<MapData>("/map"),
  publishers: () => get<string[]>("/publishers"),
  search: (p: { q: string; category?: string; country?: string; publisher?: string; from?: string; to?: string; sort?: string; page?: number }) =>
    get<SearchResult>(`/search${qs(p)}`),
  refresh: async () => {
    const res = await fetch("/api/refresh", { method: "POST" });
    if (!res.ok) throw new ApiError(res.status, "Refresh failed");
    return res.json() as Promise<{ started: boolean; message: string }>;
  },
};
