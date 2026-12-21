import { cached } from "./cache";
import { sql, type Sql } from "./db";
import { byIso, COUNTRIES, countriesInRegion, countryName, isoForPhrase, navRegionOf, REGION_NAMES } from "./geo";
import { splitCsv } from "./text";
import { computeTopics, leadArticle, type Topic, type TopicArticle } from "./pipeline";
import type {
  Article, ArticleDetail, CategoryPage, CategoryRef, CountryCount, CountryPage, CountryRef, Home, MapData, Page,
  RegionPage, SearchResult, Story, StoryDetail, TickerItem, TimelineEntry,
} from "@/lib/types";

/** Read side: assembles API responses from stored, processed data. Mirrors the DTOs in lib/types.ts. */

export class NotFoundError extends Error {}

const HOUR = 3600_000;
const hoursAgo = (h: number) => new Date(Date.now() - h * HOUR);
const iso = (d: Date | null) => (d ? d.toISOString() : null);

interface ArticleRow {
  id: number; title: string; summary: string | null; original_url: string; image_url: string | null; publisher: string;
  published_at: Date; primary_category: string | null; country: string | null; region: string | null;
  story_cluster_id: number | null; source_id: number; description: string | null;
}
interface ClusterRow {
  id: number; primary_headline: string; summary: string | null; summary_type: string | null; summary_generated_at: Date | null;
  first_published_at: Date; last_updated_at: Date; importance_score: number; publisher_count: number; article_count: number;
  primary_category: string | null; country: string | null; region: string | null; status: string; keywords: string | null;
}

const A_COLS = "a.id, a.title, a.summary, a.original_url, a.image_url, a.publisher, a.published_at, a.primary_category, a.country, a.region, a.story_cluster_id, a.source_id, a.description";
const C_COLS = "c.id, c.primary_headline, c.summary, c.summary_type, c.summary_generated_at, c.first_published_at, c.last_updated_at, c.importance_score, c.publisher_count, c.article_count, c.primary_category, c.country, c.region, c.status, c.keywords";

// ---------------------------------------------------------------- mapping

async function credibility(db: Sql): Promise<(id: number) => number> {
  // Source weights only change when a source is edited, so they are read at most once a minute.
  const m = await cached("news_source:cred", 60_000, async () => {
    const rows = await db<{ id: number; credibility_weight: number }[]>`select id, credibility_weight from news_source`;
    return new Map(rows.map((r) => [r.id, r.credibility_weight]));
  });
  return (id) => m.get(id) ?? 0.7;
}

export async function mapArticles(db: Sql, list: ArticleRow[]): Promise<Article[]> {
  if (!list.length) return [];
  const ids = list.map((a) => a.id);
  const cats = await db<{ article_id: number; slug: string }[]>`
    select ac.article_id, c.slug from article_category ac join category c on c.id = ac.category_id
    where ac.article_id = any(${ids}::bigint[]) order by c.sort_order`;
  const catMap = new Map<number, string[]>();
  for (const r of cats) (catMap.get(r.article_id) ?? catMap.set(r.article_id, []).get(r.article_id)!).push(r.slug);
  const clusterIds = [...new Set(list.map((a) => a.story_cluster_id).filter((x): x is number => x != null))];
  const clusters = clusterIds.length
    ? await db<{ id: number; summary: string | null; summary_type: string | null; publisher_count: number; status: string }[]>`
        select id, summary, summary_type, publisher_count, status from story_cluster where id = any(${clusterIds}::bigint[])`
    : [];
  const cl = new Map(clusters.map((c) => [c.id, c]));
  return list.map((a) => {
    const c = a.story_cluster_id != null ? cl.get(a.story_cluster_id) : undefined;
    const ai = !!c && c.summary_type === "AI" && !!c.summary;
    return {
      id: a.id, title: a.title, summary: ai ? c!.summary : a.summary, summaryType: ai ? "AI" : a.summary ? "EXCERPT" : null,
      url: a.original_url, imageUrl: a.image_url, publisher: a.publisher, publishedAt: a.published_at.toISOString(),
      category: a.primary_category, categories: catMap.get(a.id) ?? [], country: a.country, countryName: countryName(a.country),
      region: a.region, storyId: a.story_cluster_id, coverage: c ? c.publisher_count : 1,
      status: (c?.status ?? "NORMAL") as Article["status"],
    };
  });
}

/** Undo a `flat()`: hand each key back its own slice of the mapped list, in order. */
function splitBack<K>(keys: readonly K[], parts: readonly unknown[][], mapped: Article[]): (readonly [K, Article[]])[] {
  let at = 0;
  return keys.map((k, i) => { const n = parts[i].length; const out = [k, mapped.slice(at, at + n)] as const; at += n; return out; });
}

export async function mapStories(db: Sql, input: ClusterRow[]): Promise<Story[]> {
  const list = [...new Map(input.map((c) => [c.id, c])).values()];
  if (!list.length) return [];
  const rows = await db<ArticleRow[]>`
    select ${db.unsafe(A_COLS)} from article a where a.story_cluster_id = any(${list.map((c) => c.id)}::bigint[])
    order by a.published_at asc, a.id asc`;
  const members = new Map<number, ArticleRow[]>();
  for (const r of rows) (members.get(r.story_cluster_id!) ?? members.set(r.story_cluster_id!, []).get(r.story_cluster_id!)!).push(r);
  const cred = await credibility(db);
  const leads = new Map<number, ArticleRow>();
  for (const c of list) { const m = members.get(c.id); if (m?.length) leads.set(c.id, leadArticle(m, cred)); }
  const leadDtos = new Map((await mapArticles(db, [...leads.values()])).map((d) => [d.id, d]));
  const out: Story[] = [];
  for (const c of list) {
    const m = members.get(c.id);
    const lead = leads.get(c.id);
    if (!m?.length || !lead) continue;
    const image = lead.image_url ?? [...m].reverse().find((a) => a.image_url)?.image_url ?? null;
    out.push({
      id: c.id, headline: c.primary_headline, summary: c.summary, summaryType: c.summary ? (c.summary_type as Story["summaryType"]) : null,
      summaryGeneratedAt: iso(c.summary_generated_at), firstPublishedAt: c.first_published_at.toISOString(),
      lastUpdatedAt: c.last_updated_at.toISOString(), publisherCount: c.publisher_count, articleCount: c.article_count,
      status: c.status as Story["status"], category: c.primary_category, country: c.country, countryName: countryName(c.country),
      region: c.region, imageUrl: image, publishers: [...new Set(m.map((a) => a.publisher))],
      keywords: splitCsv(c.keywords).slice(0, 6), lead: leadDtos.get(lead.id) ?? null,
    });
  }
  return out;
}

// ---------------------------------------------------------------- repositories

function filters(db: Sql, category: string | null, countries: string[] | null) {
  return db`
    ${category ? db`and exists (select 1 from article_category ac join category cat on cat.id = ac.category_id
                                where ac.article_id = a.id and cat.slug = ${category})` : db``}
    ${countries ? db`and (a.country = any(${countries}::text[]) or (a.country is null
                         and a.source_id in (select id from news_source where country = any(${countries}::text[]))))` : db``}`;
}

/**
 * Stories about these countries. A story without a country of its own counts when one of these countries' own
 * publishers covers it; a story placed in another country does not, however widely it is covered.
 */
function clusterIn(db: Sql, countries: string[] | null) {
  return countries ? db`and (c.country = any(${countries}::text[]) or (c.country is null and exists (
      select 1 from article a where a.story_cluster_id = c.id and not a.archived
        and a.source_id in (select id from news_source where country = any(${countries}::text[])))))` : db``;
}

/** Sources' standing in their own country (audience reach and trust), as a small ranking bonus. */
const STANDING = "coalesce((select s.standing from news_source s where s.id = a.source_id), 0.4)";

const latest = (db: Sql, category: string | null, countries: string[] | null, off: number, lim: number) => db<ArticleRow[]>`
  select ${db.unsafe(A_COLS)} from article a where not a.archived ${filters(db, category, countries)}
  order by a.published_at desc offset ${off} limit ${lim}`;

const important = (db: Sql, category: string | null, countries: string[] | null, since: Date, off: number, lim: number) => db<ArticleRow[]>`
  select ${db.unsafe(A_COLS)} from article a where not a.archived and a.published_at > ${since} ${filters(db, category, countries)}
  order by a.importance_score + ${db.unsafe(STANDING)} desc, a.published_at desc offset ${off} limit ${lim}`;

const trendingArticles = (db: Sql, category: string | null, countries: string[] | null, since: Date, off: number, lim: number) => db<ArticleRow[]>`
  select ${db.unsafe(A_COLS)} from article a join story_cluster c on c.id = a.story_cluster_id
  where not a.archived and a.published_at > ${since} ${filters(db, category, countries)}
  order by c.publisher_count desc, c.last_updated_at desc, a.published_at desc offset ${off} limit ${lim}`;

const topSince = (db: Sql, since: Date, off: number, lim: number, countries: string[] | null = null) => db<ClusterRow[]>`
  select ${db.unsafe(C_COLS)} from story_cluster c where c.last_updated_at > ${since} ${clusterIn(db, countries)}
  order by c.importance_score desc offset ${off} limit ${lim}`;

const breakingClusters = (db: Sql, lim: number, countries: string[] | null = null) => db<ClusterRow[]>`
  select ${db.unsafe(C_COLS)} from story_cluster c where c.status = 'BREAKING' ${clusterIn(db, countries)} order by c.breaking_since desc nulls last limit ${lim}`;

const developingClusters = (db: Sql, since: Date, lim: number, countries: string[] | null = null) => db<ClusterRow[]>`
  select ${db.unsafe(C_COLS)} from story_cluster c where c.status in ('BREAKING', 'DEVELOPING') and c.last_updated_at > ${since}
    ${clusterIn(db, countries)}
  order by c.importance_score desc limit ${lim}`;

const topByCategory = (db: Sql, slug: string, since: Date, lim: number) => db<ClusterRow[]>`
  select ${db.unsafe(C_COLS)} from story_cluster c where c.last_updated_at > ${since}
    and exists (select 1 from article a join article_category ac on ac.article_id = a.id join category cat on cat.id = ac.category_id
                where a.story_cluster_id = c.id and cat.slug = ${slug} and not a.archived)
  order by c.importance_score desc limit ${lim}`;

const topByCountries = (db: Sql, isos: string[], since: Date, lim: number) => db<ClusterRow[]>`
  select ${db.unsafe(C_COLS)} from story_cluster c where c.last_updated_at > ${since}
    and exists (select 1 from article a where a.story_cluster_id = c.id and not a.archived and a.country = any(${isos}::text[]))
  order by c.importance_score desc limit ${lim}`;

const countryActivity = (db: Sql, since: Date) => db<{ iso2: string; articles: number; stories: number }[]>`
  select country as iso2, count(*)::int as articles, count(distinct story_cluster_id)::int as stories
  from article where not archived and published_at > ${since} and country is not null group by country`;

const toCount = (r: { iso2: string; articles: number; stories: number }): CountryCount =>
  ({ iso2: r.iso2, name: countryName(r.iso2), articles: r.articles, stories: r.stories });

async function topicsFor(db: Sql, articles: { id: number }[], minPublishers: number, limit: number): Promise<Topic[]> {
  if (!articles.length) return [];
  const rows = await db<TopicArticle[]>`
    select keywords, people, organizations, countries, publisher, story_cluster_id, primary_category
    from article where id = any(${articles.map((a) => a.id)}::bigint[])`;
  return computeTopics(rows, [], minPublishers, limit);
}

// ---------------------------------------------------------------- home

const HOME_SECTIONS = ["world", "politics", "business", "technology", "cybersecurity", "sports", "science", "entertainment", "environment"];

/** Top stories with at most 3 per category and 3 per country, so one topic cannot dominate. */
function diversify(pool: ClusterRow[], n: number): ClusterRow[] {
  const out: ClusterRow[] = [];
  const perCat = new Map<string, number>(), perCountry = new Map<string, number>();
  for (const c of pool) {
    const cat = c.primary_category ?? "", cc = c.country ?? "";
    if ((perCat.get(cat) ?? 0) >= 3 || (cc && (perCountry.get(cc) ?? 0) >= 3)) continue;
    out.push(c);
    perCat.set(cat, (perCat.get(cat) ?? 0) + 1);
    if (cc) perCountry.set(cc, (perCountry.get(cc) ?? 0) + 1);
    if (out.length >= n) break;
  }
  for (const c of pool) { if (out.length >= n) break; if (!out.includes(c)) out.push(c); }
  return out;
}

/** One article per story, preferring stories not already in Top Stories; backfills if the section would be thin. */
function onePerStory(list: ArticleRow[], preferNot: Set<number>, n: number): ArticleRow[] {
  const out: ArticleRow[] = [];
  const seen = new Set<number>();
  for (const a of list) {
    const id = a.story_cluster_id;
    if (id != null && (preferNot.has(id) || seen.has(id))) continue;
    if (id != null) seen.add(id);
    out.push(a);
    if (out.length >= n) return out;
  }
  for (const a of list) {
    if (out.length >= n) break;
    const id = a.story_cluster_id;
    if (id != null && preferNot.has(id) && !seen.has(id)) { seen.add(id); out.push(a); }
  }
  return out;
}

export async function home(countries: string[] | null = null): Promise<Home> {
  const db = sql();
  let pool = await topSince(db, hoursAgo(24), 0, 60, countries);
  if (pool.length < 8) pool = await topSince(db, hoursAgo(72), 0, 60, countries);
  const topStories = await mapStories(db, diversify(pool, 8));
  const shown = new Set(topStories.map((s) => s.id));
  const picked = await Promise.all(HOME_SECTIONS.map(async (slug) => {
    let list = await important(db, slug, countries, hoursAgo(36), 0, 30);
    if (list.length < 4) list = await latest(db, slug, countries, 0, 30);
    return onePerStory(list, shown, 4);
  }));
  // One mapping pass for every section, not one per section.
  const sectionLists = splitBack(HOME_SECTIONS, picked, await mapArticles(db, picked.flat()));
  const [ov, trending, breaking] = await Promise.all([overview(db, countries), trendingTopics(10, countries), breakingTicker(countries)]);
  return { overview: ov, topStories, highlights: Object.fromEntries(sectionLists), trending, breaking };
}

async function overview(db: Sql, countries: string[] | null) {
  const since = hoursAgo(24);
  const [activity, significant, total, publishers, developing, latestRows] = await Promise.all([
    countryActivity(db, since),
    db<{ n: number }[]>`select count(*)::int as n from story_cluster where last_updated_at > ${since} and publisher_count >= 2`,
    db<{ n: number }[]>`select count(*)::int as n from story_cluster where last_updated_at > ${since}`,
    db<{ n: number }[]>`select count(distinct publisher)::int as n from article where published_at > ${since}`,
    developingClusters(db, since, 5, countries),
    latest(db, null, countries, 0, 6),
  ]);
  return {
    significantStories: significant[0].n, totalStories: total[0].n, countriesCovered: activity.length,
    publishersReporting: publishers[0].n, developing: await mapStories(db, developing),
    topCountries: [...activity].sort((a, b) => b.stories - a.stories).slice(0, 6).map(toCount),
    latest: await mapArticles(db, latestRows),
  };
}

export async function breakingTicker(countries: string[] | null = null): Promise<TickerItem[]> {
  const db = sql();
  const stories = await mapStories(db, await breakingClusters(db, 10, countries));
  return stories.map((s) => ({
    storyId: s.id, headline: s.headline, publisher: s.lead?.publisher ?? null, publishedAt: s.lastUpdatedAt,
    url: s.lead?.url ?? null, publisherCount: s.publisherCount, status: s.status,
  }));
}

export async function trendingTopics(limit: number, countries: string[] | null = null): Promise<Topic[]> {
  const db = sql();
  if (countries) {
    // Topics among these countries' news: computed on demand, since the stored list is worldwide.
    const recent = await db<TopicArticle[]>`
      select keywords, people, organizations, countries, publisher, story_cluster_id, primary_category
      from article a where a.published_at > ${hoursAgo(24)} and not a.archived ${filters(db, null, countries)}`;
    return computeTopics(recent, [], 2, limit);
  }
  const stored = await db<{ topic: string; category: string | null; score: number; article_count: number; publisher_count: number }[]>`
    select topic, category, score, article_count, publisher_count from trending_topic order by score desc limit ${limit}`;
  if (stored.length) {
    return stored.map((t) => ({ topic: t.topic, category: t.category, score: t.score, articleCount: t.article_count, publisherCount: t.publisher_count }));
  }
  // Before the first scheduled recalculation, compute from current data rather than show nothing.
  const recent = await db<TopicArticle[]>`
    select keywords, people, organizations, countries, publisher, story_cluster_id, primary_category
    from article where published_at > ${hoursAgo(24)} and not archived`;
  return computeTopics(recent, [], 3, limit);
}

// ---------------------------------------------------------------- feeds

export async function feed(p: { sort: string; category: string | null; country: string | null; region: string | null; countries?: string[] | null; page: number; size: number }): Promise<Page<Article>> {
  const db = sql();
  const size = Math.max(1, Math.min(p.size, 50));
  const page = Math.max(0, Math.min(p.page, 200));
  const isos = p.country ? [p.country.toUpperCase()] : p.region ? countriesInRegion(p.region) : p.countries ?? null;
  const off = page * size;
  const list = p.sort === "important" ? await important(db, p.category, isos, hoursAgo(48), off, size + 1)
    : p.sort === "trending" ? await trendingArticles(db, p.category, isos, hoursAgo(12), off, size + 1)
    : await latest(db, p.category, isos, off, size + 1);
  return { items: await mapArticles(db, list.slice(0, size)), page, size, hasMore: list.length > size };
}

export async function topStories(page: number, size: number, countries: string[] | null = null): Promise<Page<Story>> {
  const db = sql();
  size = Math.max(1, Math.min(size, 50));
  page = Math.max(0, Math.min(page, 100));
  const list = await topSince(db, hoursAgo(36), page * size, size + 1, countries);
  return { items: await mapStories(db, list.slice(0, size)), page, size, hasMore: list.length > size };
}

export async function breakingAndDeveloping(countries: string[] | null = null): Promise<Story[]> {
  const db = sql();
  const [b, d] = await Promise.all([breakingClusters(db, 20, countries), developingClusters(db, hoursAgo(24), 30, countries)]);
  return mapStories(db, [...b, ...d]);
}

// ---------------------------------------------------------------- detail pages

const membersAsc = (db: Sql, clusterId: number) => db<ArticleRow[]>`
  select ${db.unsafe(A_COLS)} from article a where a.story_cluster_id = ${clusterId} order by a.published_at asc, a.id asc`;

async function clusterById(db: Sql, id: number): Promise<ClusterRow | null> {
  const rows = await db<ClusterRow[]>`select ${db.unsafe(C_COLS)} from story_cluster c where c.id = ${id}`;
  return rows[0] ?? null;
}

export async function story(id: number): Promise<StoryDetail> {
  const db = sql();
  const c = await clusterById(db, id);
  if (!c) throw new NotFoundError("Story not found");
  const [s] = await mapStories(db, [c]);
  if (!s) throw new NotFoundError("Story not found");
  const dtos = await mapArticles(db, await membersAsc(db, id));
  const timeline: TimelineEntry[] = dtos.map((d, i) => ({
    article: d,
    latest: i === dtos.length - 1 && dtos.length > 1,
    newSinceSummary: c.summary_type === "AI" && !!c.summary_generated_at && new Date(d.publishedAt) > c.summary_generated_at,
  }));
  return { story: s, timeline, related: await related(db, c) };
}

export async function article(id: number): Promise<ArticleDetail> {
  const db = sql();
  const rows = await db<ArticleRow[]>`select ${db.unsafe(A_COLS)} from article a where a.id = ${id}`;
  const a = rows[0];
  if (!a) throw new NotFoundError("Article not found");
  const [dto] = await mapArticles(db, [a]);
  let storyDto: Story | null = null;
  let others: Article[] = [];
  let rel: Story[] = [];
  if (a.story_cluster_id != null) {
    const c = await clusterById(db, a.story_cluster_id);
    if (c) {
      storyDto = (await mapStories(db, [c]))[0] ?? null;
      others = await mapArticles(db, (await membersAsc(db, c.id)).filter((x) => x.id !== a.id));
      rel = await related(db, c);
    }
  }
  return { article: dto, description: a.description, story: storyDto, otherCoverage: others, related: rel };
}

async function related(db: Sql, c: ClusterRow): Promise<Story[]> {
  const kw = new Set(splitCsv(c.keywords).map((s) => s.toLowerCase()));
  const pool: ClusterRow[] = [];
  if (c.country) pool.push(...await topByCountries(db, [c.country], hoursAgo(96), 25));
  if (c.primary_category) pool.push(...await topByCategory(db, c.primary_category, hoursAgo(72), 25));
  const uniq = new Map<number, ClusterRow>();
  for (const x of pool) if (x.id !== c.id && !uniq.has(x.id)) uniq.set(x.id, x);
  const score = (x: ClusterRow) => splitCsv(x.keywords).filter((k) => kw.has(k.toLowerCase())).length * 2
    + (x.country === c.country ? 1 : 0) + (x.primary_category === c.primary_category ? 0.5 : 0) + x.importance_score * 0.05;
  return mapStories(db, [...uniq.values()].sort((x, y) => score(y) - score(x)).slice(0, 4));
}

// ---------------------------------------------------------------- categories, countries, regions

export async function categories(): Promise<CategoryRef[]> {
  return cached("category:list", 10 * 60_000, () => sql()<CategoryRef[]>`select slug, name, description from category order by sort_order`);
}

export async function category(slug: string): Promise<CategoryPage> {
  const db = sql();
  const all = await categories();
  const cat = all.find((c) => c.slug === slug);
  if (!cat) throw new NotFoundError("Unknown category");
  let top = await mapStories(db, await topByCategory(db, slug, hoursAgo(48), 13));
  if (!top.length) top = await mapStories(db, await topByCategory(db, slug, hoursAgo(24 * 7), 13));
  const [recent, latestRows, relatedSlugs] = await Promise.all([
    important(db, slug, null, hoursAgo(48), 0, 300),
    latest(db, slug, null, 0, 20),
    db<{ slug: string }[]>`
      select c2.slug from article_category ac1
      join category c1 on c1.id = ac1.category_id and c1.slug = ${slug}
      join article_category ac2 on ac2.article_id = ac1.article_id and ac2.category_id <> ac1.category_id
      join category c2 on c2.id = ac2.category_id
      join article a on a.id = ac1.article_id and a.published_at > ${hoursAgo(24 * 7)}
      group by c2.slug order by count(*) desc limit 4`,
  ]);
  const bySlug = new Map(all.map((c) => [c.slug, c]));
  return {
    category: cat, featured: top[0] ?? null, topStories: top.slice(1), latest: await mapArticles(db, latestRows),
    trending: await topicsFor(db, recent, 2, 8),
    related: relatedSlugs.map((r) => bySlug.get(r.slug)).filter((x): x is CategoryRef => !!x),
  };
}

const countryRef = (iso2: string): CountryRef => {
  const c = byIso(iso2)!;
  return { iso2: c.iso2, name: c.name, region: navRegionOf(c.iso2), lat: c.lat, lon: c.lon };
};

export async function country(code: string): Promise<CountryPage> {
  const db = sql();
  const c = byIso(code);
  if (!c) throw new NotFoundError("Unknown country");
  const isos = [c.iso2];
  const top = await mapStories(db, await topByCountries(db, isos, hoursAgo(72), 12));
  const SECTIONS = ["politics", "business", "technology", "sports"];
  const [sectionRows, activity, recent, international, latestRows] = await Promise.all([
    Promise.all(SECTIONS.map((s) => important(db, s, isos, hoursAgo(72), 0, 4))),
    countryActivity(db, hoursAgo(24)),
    important(db, null, isos, hoursAgo(72), 0, 300),
    db<ArticleRow[]>`
      select ${db.unsafe(A_COLS)} from article a
      where not a.archived and a.published_at > ${hoursAgo(72)}
        and a.country <> ${c.iso2} and ${c.iso2} = any(string_to_array(a.countries, ','))
      order by a.importance_score desc limit 6`,
    latest(db, null, isos, 0, 15),
  ]);
  const row = activity.find((r) => r.iso2 === c.iso2);
  // One mapping pass for sections, international and latest together.
  const sections = new Map<string, Article[]>();
  const extra = new Map<string, Article[]>();
  const groups = [...SECTIONS.map((k, i) => [k, sectionRows[i]] as const), ["@international", international] as const, ["@latest", latestRows] as const];
  for (const [k, v] of splitBack(groups.map(([k]) => k), groups.map(([, v]) => v), await mapArticles(db, groups.flatMap(([, v]) => v)))) {
    (k.startsWith("@") ? extra : sections).set(k.replace("@", ""), v);
  }
  return {
    country: countryRef(c.iso2), articles24h: row?.articles ?? 0, stories24h: row?.stories ?? 0, topStories: top,
    breaking: top.filter((s) => s.status !== "NORMAL"), sections: Object.fromEntries(sections),
    international: extra.get("international") ?? [], latest: extra.get("latest") ?? [],
    trending: await topicsFor(db, recent, 2, 8),
  };
}

/** Top stories about one country over the last `hours`, for the daily briefing's national section. */
export async function nationalStories(code: string, hours: number, limit: number): Promise<Story[]> {
  const db = sql();
  return mapStories(db, await topByCountries(db, [code], hoursAgo(hours), limit));
}

export async function region(slug: string): Promise<RegionPage> {
  const db = sql();
  const name = REGION_NAMES[slug];
  if (!name) throw new NotFoundError("Unknown region");
  const isos = countriesInRegion(slug);
  const isoSet = new Set(isos);
  const [activity, topRows, recent, latestRows] = await Promise.all([
    countryActivity(db, hoursAgo(24)),
    topByCountries(db, isos, hoursAgo(48), 13),
    important(db, null, isos, hoursAgo(48), 0, 300),
    latest(db, null, isos, 0, 20),
  ]);
  const top = await mapStories(db, topRows);
  return {
    slug, name,
    countries: activity.filter((r) => isoSet.has(r.iso2)).sort((a, b) => b.stories - a.stories).map(toCount),
    featured: top[0] ?? null, topStories: top.slice(1), latest: await mapArticles(db, latestRows),
    trending: await topicsFor(db, recent, 2, 8),
  };
}

// ---------------------------------------------------------------- map, lists, search

export async function mapData(): Promise<MapData> {
  const db = sql();
  const [events, activity] = await Promise.all([
    db<{ id: number; title: string; event_type: string; country: string | null; latitude: number; longitude: number;
      location_precision: string; verified: boolean; severity: string | null; event_time: Date | null; cluster_id: number | null; source_url: string | null }[]>`
      select id, title, event_type, country, latitude, longitude, location_precision, verified, severity, event_time, cluster_id, source_url
      from map_event order by event_time desc nulls last limit 800`,
    countryActivity(db, hoursAgo(48)),
  ]);
  return {
    events: events.map((e) => ({
      id: e.id, title: e.title, type: e.event_type as MapData["events"][number]["type"], country: e.country, lat: e.latitude,
      lon: e.longitude, precision: e.location_precision as "EXACT" | "COUNTRY", verified: e.verified, severity: e.severity,
      time: iso(e.event_time), storyId: e.cluster_id, sourceUrl: e.source_url,
    })),
    countries: activity.map(toCount),
  };
}

export function countries(): CountryRef[] {
  return COUNTRIES.map((c) => countryRef(c.iso2)).sort((a, b) => a.name.localeCompare(b.name));
}

export async function publishers(): Promise<string[]> {
  return cached("article:publishers", 10 * 60_000, async () => {
    const rows = await sql()<{ publisher: string }[]>`select distinct publisher from article order by publisher`;
    return rows.map((r) => r.publisher);
  });
}

export async function search(p: { q: string; category: string | null; country: string | null; publisher: string | null;
  from: Date | null; to: Date | null; sort: string; page: number; size: number }): Promise<SearchResult> {
  const db = sql();
  const size = Math.max(1, Math.min(p.size, 50));
  const page = Math.max(0, Math.min(p.page, 100));
  const q = p.q.trim().slice(0, 200);
  const matchedCountry = q ? isoForPhrase(q) : null;
  const where = db`
    ${q ? (matchedCountry
      ? db`and (a.search_tsv @@ websearch_to_tsquery('english', ${q}) or a.country = ${matchedCountry})`
      : db`and a.search_tsv @@ websearch_to_tsquery('english', ${q})`) : db``}
    ${p.category ? db`and exists (select 1 from article_category ac join category c on c.id = ac.category_id
                                  where ac.article_id = a.id and c.slug = ${p.category})` : db``}
    ${p.country ? db`and a.country = ${p.country.toUpperCase()}` : db``}
    ${p.publisher ? db`and a.publisher = ${p.publisher}` : db``}
    ${p.from ? db`and a.published_at >= ${p.from}` : db``}
    ${p.to ? db`and a.published_at <= ${p.to}` : db``}`;
  // Relevance blended with a gentle recency boost so fresh coverage of a topic surfaces first.
  const order = p.sort === "latest" || !q
    ? db`order by a.published_at desc`
    : db`order by ts_rank_cd(a.search_tsv, websearch_to_tsquery('english', ${q}))
           * (1 + 1.0 / (1 + extract(epoch from (now() - a.published_at)) / 86400.0)) desc, a.published_at desc`;
  const rows = await db<ArticleRow[]>`
    select ${db.unsafe(A_COLS)} from article a where true ${where} ${order} limit ${size + 1} offset ${page * size}`;
  return { items: await mapArticles(db, rows.slice(0, size)), page, hasMore: rows.length > size, matchedCountry };
}
