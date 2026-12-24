import { randomUUID } from "node:crypto";
import { config } from "./config";
import { sql, type Sql } from "./db";
import { analyzeGeo, byIso, isoForPhrase, navRegionOf, GEO_TOKENS } from "./geo";
import { classify, extractEntities, severity } from "./categorize";
import { signature, similarity } from "./similarity";
import {
  joinCsv, normalizeTitle, plainText, safeHttpUrl, sentences, splitCsv, STOPWORDS, stripPublisherSuffix, truncate, urlHash,
} from "./text";
import { fetchSource, ProviderError, type FetchedItem, type SourceRow } from "./providers";
import { fetchIncidents, INCIDENT_SOURCE_TYPES, storeIncidents } from "./incidents";
import { sendLocationAlerts } from "./push";
import { aiEnabled, analyzeCluster, sameEvent, validateInsight, type ArticleBrief, type ValidatedInsight } from "./ai";

/*
 * The ingestion pipeline, run by /api/cron/ingest. Serverless functions have no long-lived scheduler,
 * so each invocation does whatever is due (per-source intervals, trending, archival) within a time
 * budget, guarded by a row lock so overlapping invocations never run the pipeline twice.
 */

// ---------------------------------------------------------------- types

export interface SourceFull extends SourceRow {
  website: string; country: string | null; credibility_weight: number; active: boolean; priority: string;
  category_hint: string | null; country_hint: string | null; region_hint: string | null;
  last_attempt_at: Date | null; last_success_at: Date | null; last_error: string | null;
  consecutive_failures: number; backoff_until: Date | null; last_item_count: number;
}

/** What article processing needs to know about a source. */
type SourceHints = Pick<SourceFull, "id" | "category_hint" | "country_hint" | "region_hint">;

interface PendingArticle {
  id: number; source_id: number; title: string; description: string | null; publisher: string; published_at: Date;
}

interface MemberRow {
  id: number; source_id: number; publisher: string; published_at: Date; title: string; description: string | null;
  summary: string | null; keywords: string | null; primary_category: string | null; country: string | null;
  region: string | null; countries: string | null; importance_score: number; story_cluster_id: number;
}

interface ClusterRow {
  id: number; primary_headline: string; summary: string | null; summary_type: string | null; first_published_at: Date;
  last_updated_at: Date; importance_score: number; publisher_count: number; article_count: number;
  primary_category: string | null; country: string | null; region: string | null; status: string;
  breaking_since: Date | null; keywords: string | null; summary_article_count: number; developing_hint: boolean;
}

export interface RunResult {
  ran: boolean; reason?: string; sourcesOk: number; sourcesFailed: number; newArticles: number; newHazards: number; newIncidents: number; pushSent?: number;
  processed: number; summarized: number; trending: boolean; archival: boolean; ms: number;
}

const HOUR = 3600_000;
const ago = (ms: number) => new Date(Date.now() - ms);

// ---------------------------------------------------------------- lock

async function acquireLock(db: Sql, holder: string, ttlSec: number): Promise<boolean> {
  const rows = await db`
    update job_lock set locked_until = now() + make_interval(secs => ${ttlSec}), holder = ${holder}
    where name = 'pipeline' and locked_until < now() returning name`;
  return rows.length > 0;
}

async function releaseLock(db: Sql, holder: string) {
  await db`update job_lock set locked_until = 'epoch', holder = null where name = 'pipeline' and holder = ${holder}`;
}

export async function pipelineBusy(): Promise<boolean> {
  const rows = await sql()`select 1 from job_lock where name = 'pipeline' and locked_until > now()`;
  return rows.length > 0;
}

async function dueJob(db: Sql, name: string, intervalMs: number): Promise<boolean> {
  const rows = await db`
    update job_state set last_run_at = now()
    where name = ${name} and last_run_at < now() - make_interval(secs => ${intervalMs / 1000}) returning name`;
  return rows.length > 0;
}

/** Global debounce for the public "refresh" button: at most once per 2 minutes. */
export async function claimManualRefresh(): Promise<boolean> {
  const db = sql();
  await db`insert into job_state (name) values ('manual_refresh') on conflict do nothing`;
  return dueJob(db, "manual_refresh", 120_000);
}

// ---------------------------------------------------------------- sources

async function registerOptionalSources(db: Sql) {
  if (!config.providers.newsApiKey) return;
  for (const cc of config.providers.newsApiCountries) {
    const code = cc.toLowerCase();
    if (!/^[a-z]{2}$/.test(code)) continue;
    const url = `https://newsapi.org/v2/top-headlines?country=${code}&pageSize=50`;
    await db`
      insert into news_source (name, website, feed_url, source_type, credibility_weight, priority, country_hint)
      values ('NewsAPI', 'https://newsapi.org', ${url}, 'NEWSAPI', 0.75, 'NORMAL', ${code.toUpperCase()})
      on conflict (feed_url) do nothing`;
  }
}

async function dueSources(db: Sql, opts: { highOnly: boolean; all: boolean }): Promise<SourceFull[]> {
  const high = config.schedule.highPriorityMs / 1000 - 30;
  const general = config.schedule.generalMs / 1000 - 30;
  return db<SourceFull[]>`
    select * from news_source
    where active and (backoff_until is null or backoff_until < now())
      and (${!opts.highOnly} or priority = 'HIGH')
      and (${opts.all} or last_attempt_at is null
           or last_attempt_at < now() - make_interval(secs => case when priority = 'HIGH' then ${high}::float8 else ${general}::float8 end))
    order by priority = 'HIGH' desc, last_attempt_at asc nulls first`;
}

async function recordSuccess(db: Sql, s: SourceFull, items: number, etag: string | null, lastModified: string | null) {
  const e = etag != null ? (etag.length > 290 ? null : etag) : s.etag;
  const lm = lastModified != null ? (lastModified.length > 95 ? null : lastModified) : s.last_modified;
  await db`
    update news_source set last_attempt_at = now(), last_success_at = now(), last_error = null, consecutive_failures = 0,
      backoff_until = null, last_item_count = ${items}, etag = ${e}, last_modified = ${lm}
    where id = ${s.id}`;
}

/** Exponential backoff (2, 4, 8 … capped at 120 minutes) or the provider's Retry-After. */
async function recordFailure(db: Sql, s: SourceFull, err: unknown) {
  const failures = s.consecutive_failures + 1;
  const msg = truncate(err instanceof Error ? err.message || err.name : String(err), 990);
  const retryAfter = err instanceof ProviderError ? err.retryAfterSec : null;
  const backoffSec = retryAfter ?? Math.min(120, 2 ** Math.min(7, failures)) * 60;
  const backoff = failures >= 2 || retryAfter != null ? new Date(Date.now() + backoffSec * 1000) : null;
  await db`
    update news_source set last_attempt_at = now(), consecutive_failures = ${failures}, last_error = ${msg},
      backoff_until = ${backoff}
    where id = ${s.id}`;
  console.warn(`source ${s.id} (${s.name}) failed [${failures}x]: ${msg}`);
}

// ---------------------------------------------------------------- storing

interface Prepared {
  external_id: string; title: string; title_normalized: string; description: string | null; original_url: string;
  url_hash: string; image_url: string | null; source_id: number; publisher: string; published_at: Date;
  processing_state: string;
}

function prepare(source: SourceFull, item: FetchedItem): Prepared | null {
  const url = safeHttpUrl(item.url);
  const publisher = plainText(item.publisher || source.name, 120);
  let title = plainText(item.title, 600);
  if (!url || !title || !publisher) return null;
  title = stripPublisherSuffix(title, publisher);
  if (title.length < 12) return null;
  const now = Date.now();
  let published = item.publishedAt && !Number.isNaN(item.publishedAt.getTime()) ? item.publishedAt : new Date(now);
  if (published.getTime() > now + 10 * 60_000) published = new Date(now); // bogus future dates
  if (published.getTime() < now - config.ingestion.maxItemAgeHours * HOUR) return null;
  let image = safeHttpUrl(item.imageUrl);
  if (image?.startsWith("http://")) image = "https://" + image.substring(7);
  return {
    external_id: truncate(item.externalId || url, 990),
    title,
    title_normalized: truncate(normalizeTitle(title), 590),
    description: plainText(item.description, 1200),
    original_url: truncate(url, 1990),
    url_hash: urlHash(url),
    image_url: image ? truncate(image, 1990) : null,
    source_id: source.id,
    publisher,
    published_at: published,
    processing_state: "NEW",
  };
}

/** Sanitises and stores a source's items, skipping duplicates (same URL, same GUID, or same headline from the publisher within 3 days). */
async function storeItems(db: Sql, source: SourceFull, items: FetchedItem[]): Promise<number> {
  const seenHash = new Set<string>(), seenExt = new Set<string>();
  const rows: Prepared[] = [];
  for (const item of items) {
    const p = prepare(source, item);
    if (!p || seenHash.has(p.url_hash) || seenExt.has(p.external_id)) continue;
    seenHash.add(p.url_hash); seenExt.add(p.external_id);
    rows.push(p);
  }
  if (!rows.length) return 0;
  // The database answers with only the positions of unseen items. Most of a feed is already stored, so this
  // returns almost nothing, where fetching the matching hashes, ids and titles returned most of the feed.
  const unseen = await db<{ i: number }[]>`
    select r.i::int as i
    from unnest(${rows.map((r) => r.url_hash)}::text[], ${rows.map((r) => r.external_id)}::text[],
      ${rows.map((r) => r.title_normalized)}::text[], ${rows.map((r) => r.publisher)}::text[])
      with ordinality as r(url_hash, external_id, title_normalized, publisher, i)
    where not exists (select 1 from article a where a.url_hash = r.url_hash)
      and not exists (select 1 from article a where a.source_id = ${source.id} and a.external_id = r.external_id)
      and (r.title_normalized = '' or not exists (select 1 from article a where a.title_normalized = r.title_normalized
        and a.publisher = r.publisher and a.published_at > ${ago(72 * HOUR)}))`;
  const fresh = unseen.map((r) => rows[r.i - 1]);
  if (!fresh.length) return 0;
  const inserted = await db`
    insert into article ${db(fresh, "external_id", "title", "title_normalized", "description", "original_url", "url_hash",
      "image_url", "source_id", "publisher", "published_at", "processing_state")}
    on conflict do nothing returning id`;
  return inserted.length;
}

/** One multi-row upsert per source instead of one round-trip per hazard. Returns how many rows were new. */
async function upsertHazards(db: Sql, items: FetchedItem[]): Promise<number> {
  const byKey = new Map<string, Record<string, unknown>>();
  for (const item of items) {
    const h = item.hazard;
    if (!h || !Number.isFinite(h.lat) || !Number.isFinite(h.lon) || Math.abs(h.lat) > 90 || Math.abs(h.lon) > 180) continue;
    const key = truncate(item.externalId, 290);
    byKey.set(key, { // last one wins, so one statement never touches the same key twice
      external_key: key, title: plainText(item.title, 600) ?? truncate(h.label, 600), event_type: h.type,
      latitude: h.lat, longitude: h.lon, location_precision: "EXACT", severity: h.severity, verified: true,
      source_url: safeHttpUrl(item.url), event_time: item.publishedAt,
    });
  }
  const rows = [...byKey.values()];
  let inserted = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const out = await db<{ inserted: boolean }[]>`
      insert into map_event ${db(rows.slice(i, i + 500) as never, "external_key", "title", "event_type", "latitude", "longitude", "location_precision", "severity", "verified", "source_url", "event_time")}
      on conflict (external_key) do update set title = excluded.title, event_type = excluded.event_type,
        latitude = excluded.latitude, longitude = excluded.longitude, severity = excluded.severity,
        source_url = excluded.source_url, event_time = excluded.event_time
      returning (xmax = 0) as inserted`;
    inserted += out.filter((r) => r.inserted).length;
  }
  return inserted;
}

// ---------------------------------------------------------------- processing & clustering

/** OR tsquery from the headline's significant words; only [a-z0-9] survive so the query is always valid. */
export function toTsQuery(title: string | null): string | null {
  const words: string[] = [];
  for (const raw of (title ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    const w = raw.replace(/[^a-z0-9]/g, "");
    if (w.length >= 3 && !STOPWORDS.has(w) && !words.includes(w)) words.push(w);
    if (words.length >= 10) break;
  }
  return words.length < 2 ? null : words.join(" | ");
}

/** First sentences of the publisher's own description, up to ~320 characters. Never invents text. */
export function excerpt(description: string | null, title: string | null): string | null {
  if (!description || !description.trim()) return null;
  if (normalizeTitle(description) === normalizeTitle(title)) return null;
  let out = "";
  for (const s of sentences(description)) {
    if (out.length > 0 && out.length + s.length > 320) break;
    if (out.length > 0) out += " ";
    out += s;
    if (out.length > 200) break;
  }
  return truncate(out, 360);
}

const brief = (a: { publisher: string; title: string; description: string | null; published_at: Date | null }): ArticleBrief =>
  ({ publisher: a.publisher, title: a.title, description: a.description, publishedAt: a.published_at });

interface RunCtx {
  db: Sql; sources: Map<number, SourceHints>; categoryIds: Map<string, number>; deadline: number; llmChecks: number;
  /** Category rows gathered per batch and written once, instead of a delete + insert per article. */
  pendingCategories?: Map<number, number[]>;
}

async function processPending(ctx: RunCtx): Promise<number> {
  const { db } = ctx;
  let processed = 0;
  while (Date.now() < ctx.deadline) {
    const batch = await db<PendingArticle[]>`
      select id, source_id, title, description, publisher, published_at from article
      where processing_state = 'NEW' order by published_at asc limit 200`;
    if (!batch.length) break;
    const touched = new Set<number>();
    ctx.pendingCategories = new Map();
    try {
      for (const a of batch) {
        if (Date.now() >= ctx.deadline) break;
        try {
          touched.add(await processOne(ctx, a));
        } catch (e) {
          console.warn(`processing failed for article ${a.id}: ${String(e)}`);
          await db`update article set processing_state = 'FAILED' where id = ${a.id}`;
        }
        processed++;
      }
    } finally {
      await flushCategories(ctx);
    }
    await refreshClusters(db, [...touched]);
  }
  return processed;
}

async function processOne(ctx: RunCtx, a: PendingArticle): Promise<number> {
  const { db } = ctx;
  const source = ctx.sources.get(a.source_id) ?? null;
  const geo = analyzeGeo(a.title, a.description);
  let country = geo.primary;
  let region = geo.region;
  if (!country && source?.country_hint) { country = source.country_hint; region = navRegionOf(country); }
  if (!region && source) region = source.region_hint;
  const c = byIso(country);
  const cls = classify(a.title, a.description, source?.category_hint ?? null);
  const keywords = joinCsv(extractEntities(a.title, a.description), 600);
  const summary = excerpt(a.description, a.title);
  const countries = geo.countries.length ? geo.countries.slice(0, 8).join(",") : null;

  const clusterId = await assignCluster(ctx, a, { primaryCategory: cls.primary, country, region, summary });

  await db`
    update article set countries = ${countries}, country = ${country}, region = ${region},
      latitude = ${c?.lat ?? null}, longitude = ${c?.lon ?? null}, primary_category = ${cls.primary},
      keywords = ${keywords}, summary = ${summary}, summary_type = ${summary ? "EXCERPT" : null},
      story_cluster_id = ${clusterId}, processing_state = 'PROCESSED'
    where id = ${a.id}`;
  await setCategories(ctx, a.id, cls.categories);
  return clusterId;
}

async function setCategories(ctx: RunCtx, articleId: number, slugs: Iterable<string>) {
  const ids = [...new Set(slugs)].map((s) => ctx.categoryIds.get(s)).filter((id): id is number => id != null);
  if (ctx.pendingCategories) { ctx.pendingCategories.set(articleId, ids); return; }
  await writeCategories(ctx.db, new Map([[articleId, ids]]));
}

async function flushCategories(ctx: RunCtx) {
  const pending = ctx.pendingCategories;
  ctx.pendingCategories = undefined;
  if (pending?.size) await writeCategories(ctx.db, pending);
}

async function writeCategories(db: Sql, byArticle: Map<number, number[]>) {
  const rows = [...byArticle].flatMap(([article_id, ids]) => ids.map((category_id) => ({ article_id, category_id })));
  await db`delete from article_category where article_id = any(${[...byArticle.keys()]})`;
  if (rows.length) await db`insert into article_category ${db(rows, "article_id", "category_id")} on conflict do nothing`;
}

/**
 * Groups reports of the same event from different publishers. Candidates come from full-text search;
 * the decision uses term similarity requiring shared non-geographic terms, with an optional LLM check
 * for borderline pairs.
 */
async function assignCluster(ctx: RunCtx, a: PendingArticle,
  fields: { primaryCategory: string; country: string | null; region: string | null; summary: string | null }): Promise<number> {
  const { db } = ctx;
  const q = toTsQuery(a.title);
  let target: number | null = null;
  if (q) {
    const since = new Date(a.published_at.getTime() - config.ranking.clusterWindowHours * HOUR);
    // The story's headline comes with each candidate, so the coherence check and the "story still
    // exists" check need no extra round-trips.
    const candidates = await db<{ id: number; title: string; description: string | null; publisher: string; published_at: Date; story_cluster_id: number; country: string | null; cluster_headline: string }[]>`
      select a.id, a.title, a.description, a.publisher, a.published_at, a.story_cluster_id, a.country, sc.primary_headline as cluster_headline
      from article a join story_cluster sc on sc.id = a.story_cluster_id
      where a.published_at > ${since} and a.id <> ${a.id}
        and a.search_tsv @@ to_tsquery('english', ${q})
      order by ts_rank(a.search_tsv, to_tsquery('english', ${q})) desc limit 40`;
    const sig = signature(a.title, a.description, GEO_TOKENS);
    let best = 0;
    let bestRow: (typeof candidates)[number] | null = null;
    for (const c of candidates) {
      const s = similarity(sig, signature(c.title, c.description, GEO_TOKENS));
      if (s > best) { best = s; bestRow = c; }
    }
    if (bestRow && !coherent(sig, best, fields.country, bestRow)) bestRow = null;
    if (bestRow) {
      if (best >= config.ranking.clusterThreshold) {
        target = bestRow.story_cluster_id;
      } else if (best >= config.ranking.clusterBorderline && aiEnabled()
          && ctx.llmChecks < config.ai.maxSameEventChecksPerRun && Date.now() < ctx.deadline - 30_000) {
        ctx.llmChecks++;
        if (await sameEvent(brief(a), brief(bestRow))) target = bestRow.story_cluster_id;
      }
    }
  }
  if (target != null) return target;
  const [row] = await db<{ id: number }[]>`
    insert into story_cluster (primary_headline, first_published_at, last_updated_at, primary_category, country, region, summary, summary_type)
    values (${a.title}, ${a.published_at}, ${a.published_at}, ${fields.primaryCategory}, ${fields.country}, ${fields.region},
            ${fields.summary}, ${fields.summary ? "EXCERPT" : null})
    returning id`;
  return row.id;
}

/**
 * Guards against chaining (A~B, B~C, so A joins C's story although A and C are different events):
 * the report must also share distinctive terms with the story's current headline, and reports centred
 * on different countries need a much stronger match.
 */
function coherent(sig: ReturnType<typeof signature>, best: number, country: string | null,
  candidate: { cluster_headline: string; country: string | null }): boolean {
  if (country && candidate.country && country !== candidate.country && best < 0.6) return false;
  return similarity(sig, signature(candidate.cluster_headline, null, GEO_TOKENS)) > 0;
}

function mostCommon<T>(items: T[], f: (t: T) => string | null | undefined): string | null {
  const counts = new Map<string, number>();
  for (const it of items) { const v = f(it); if (v != null) counts.set(v, (counts.get(v) ?? 0) + 1); }
  let best: string | null = null, n = 0;
  for (const [k, v] of counts) if (v > n) { best = k; n = v; }
  return best;
}

/** Most credible publisher's most recent report, so the headline reflects the latest development. */
export function leadArticle<T extends { source_id: number; published_at: Date }>(membersAsc: T[], cred: (sourceId: number) => number): T {
  const maxCred = Math.max(...membersAsc.map((m) => cred(m.source_id)));
  let lead: T | null = null;
  for (const m of membersAsc) {
    if (cred(m.source_id) >= maxCred - 0.05 && (!lead || m.published_at.getTime() >= lead.published_at.getTime())) lead = m;
  }
  return lead ?? membersAsc[membersAsc.length - 1];
}

const MEMBER_COLS = "id, source_id, publisher, published_at, title, description, summary, keywords, primary_category, country, region, countries, importance_score, story_cluster_id";

async function membersOf(db: Sql, clusterIds: number[]): Promise<Map<number, MemberRow[]>> {
  const out = new Map<number, MemberRow[]>();
  for (let i = 0; i < clusterIds.length; i += 1000) {
    const chunk = clusterIds.slice(i, i + 1000);
    const rows = await db<MemberRow[]>`
      select ${db.unsafe(MEMBER_COLS)} from article where story_cluster_id = any(${chunk}::bigint[]) order by published_at asc, id asc`;
    for (const r of rows) {
      const l = out.get(r.story_cluster_id);
      if (l) l.push(r); else out.set(r.story_cluster_id, [r]);
    }
  }
  return out;
}

let credCache: { at: number; map: Map<number, number> } | null = null;
/** Source weights change only when an admin edits a source, so one read per minute is plenty. */
async function credibilityMap(db: Sql): Promise<Map<number, number>> {
  if (credCache && Date.now() - credCache.at < 60_000) return credCache.map;
  const rows = await db<{ id: number; credibility_weight: number }[]>`select id, credibility_weight from news_source`;
  credCache = { at: Date.now(), map: new Map(rows.map((s) => [s.id, s.credibility_weight])) };
  return credCache.map;
}

/** Recomputes counts, dates, headline and dominant category/country of clusters from their member articles. */
async function refreshClusters(db: Sql, ids: number[]) {
  if (!ids.length) return;
  const credMap = await credibilityMap(db);
  const cred = (id: number) => credMap.get(id) ?? 0.7;
  const clusters = await db<ClusterRow[]>`select * from story_cluster where id = any(${ids}::bigint[])`;
  const members = await membersOf(db, ids);
  const updates: unknown[][] = [];
  const empty: number[] = [];
  for (const c of clusters) {
    const m = members.get(c.id) ?? [];
    if (!m.length) { empty.push(c.id); continue; }
    const lead = leadArticle(m, cred);
    const country = mostCommon(m, (a) => a.country);
    const region = country ? navRegionOf(country) : mostCommon(m, (a) => a.region);
    let summary = c.summary, summaryType = c.summary_type;
    if (c.summary_type !== "AI") {
      summary = lead.summary ?? m.find((a) => a.summary)?.summary ?? null;
      summaryType = summary ? "EXCERPT" : null;
    }
    let keywords = c.keywords;
    if (c.keywords == null || c.summary_type !== "AI") {
      const kw = new Map<string, number>();
      for (const a of m) for (const k of splitCsv(a.keywords)) kw.set(k, (kw.get(k) ?? 0) + 1);
      keywords = joinCsv([...kw.entries()].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k]) => k), 600);
    }
    updates.push([c.id, truncate(lead.title, 600), summary, summaryType, m[0].published_at.toISOString(),
      m[m.length - 1].published_at.toISOString(), new Set(m.map((a) => a.publisher)).size, m.length,
      mostCommon(m, (a) => a.primary_category) ?? c.primary_category, country, region, keywords]);
  }
  if (empty.length) await db`delete from story_cluster where id = any(${empty}::bigint[])`;
  for (let i = 0; i < updates.length; i += 500) {
    const chunk = updates.slice(i, i + 500);
    await db`
      update story_cluster c set primary_headline = v.h, summary = v.s, summary_type = v.st,
        first_published_at = v.f::timestamptz, last_updated_at = v.l::timestamptz, score_base = null, publisher_count = v.pc::int,
        article_count = v.ac::int, primary_category = v.cat, country = v.cc, region = v.r, keywords = v.kw
      from (values ${db(chunk as never)}) as v(id, h, s, st, f, l, pc, ac, cat, cc, r, kw)
      where c.id = v.id::bigint`;
  }
}

// ---------------------------------------------------------------- ranking

const CATEGORY_WEIGHT: Record<string, number> = {
  world: 0.8, politics: 0.75, business: 0.6, health: 0.55, environment: 0.55, science: 0.45, cybersecurity: 0.45,
  ai: 0.4, technology: 0.4, education: 0.3, sports: 0.25, entertainment: 0.2, travel: 0.15, lifestyle: 0.1,
};

/** The part of a story's score that changes only when its reports change. Freshness is added in `rerank`. */
export function baseScore(i: { publishers: number; avgCredibility: number; category: string | null; countries: number; severity: number }): number {
  return 2 * Math.log1p(i.publishers) + 1.5 * i.avgCredibility
    + (CATEGORY_WEIGHT[i.category ?? ""] ?? 0.3) + 0.3 * Math.min(3, i.countries) + i.severity;
}

type RankMember = Pick<MemberRow, "source_id" | "publisher" | "title" | "description" | "countries" | "story_cluster_id">;

/** Works out score_base and severity for recent stories whose reports changed since the last pass. */
async function scoreChanged(db: Sql, since: Date) {
  const changed = await db<{ id: number; publisher_count: number; primary_category: string | null }[]>`
    select id, publisher_count, primary_category from story_cluster where score_base is null and last_updated_at > ${since}`;
  if (!changed.length) return;
  const credMap = await credibilityMap(db);
  for (let i = 0; i < changed.length; i += 1000) {
    const chunk = changed.slice(i, i + 1000);
    const rows = await db<RankMember[]>`
      select source_id, publisher, title, description, countries, story_cluster_id
      from article where story_cluster_id = any(${chunk.map((c) => c.id)}::bigint[])`;
    const members = new Map<number, RankMember[]>();
    for (const r of rows) {
      const l = members.get(r.story_cluster_id);
      if (l) l.push(r); else members.set(r.story_cluster_id, [r]);
    }
    const updates: unknown[][] = [];
    for (const c of chunk) {
      const m = members.get(c.id);
      if (!m) continue;
      const bestCred = new Map<string, number>();
      const countries = new Set<string>();
      let sev = 0;
      for (const a of m) {
        bestCred.set(a.publisher, Math.max(bestCred.get(a.publisher) ?? 0, credMap.get(a.source_id) ?? 0.7));
        splitCsv(a.countries).forEach((x) => countries.add(x));
        sev = Math.max(sev, severity(a.title, a.description));
      }
      const avgCredibility = [...bestCred.values()].reduce((x, y) => x + y, 0) / bestCred.size;
      updates.push([c.id, baseScore({ publishers: c.publisher_count, avgCredibility, category: c.primary_category,
        countries: countries.size, severity: sev }), sev]);
    }
    if (updates.length) await db`
      update story_cluster c set score_base = v.b::float8, severity = v.s::float8
      from (values ${db(updates as never)}) as v(id, b, s) where c.id = v.id::bigint`;
  }
}

/**
 * Re-scores stories updated in the last 72h and their articles, and sets breaking/developing status from real
 * coverage. Runs inside the database: only stories whose reports changed are downloaded (see scoreChanged).
 */
/** How far a score must move before it's written back. Small enough not to change any visible order that matters. */
const SCORE_STEP = 0.1;

async function rerank(db: Sql) {
  const now = new Date();
  const since = new Date(now.getTime() - 72 * HOUR);
  await scoreChanged(db, since);
  const r = config.ranking;
  const freshSince = new Date(now.getTime() - r.breakingMaxAgeHours * HOUR);
  const windowStart = new Date(now.getTime() - r.breakingWindowHours * HOUR);
  const activeSince = new Date(now.getTime() - 12 * HOUR);
  await db`
    with recent as (
      select a.story_cluster_id as id, count(distinct a.publisher) as publishers
      from article a join story_cluster c on c.id = a.story_cluster_id
      where a.published_at > ${windowStart} and c.first_published_at > ${freshSince}
      group by a.story_cluster_id
    ), scored as (
      select c.id,
        c.score_base + 3 * exp(-greatest(0, extract(epoch from ${now}::timestamptz - c.last_updated_at)::float8 / 3600) / 8) as score,
        coalesce(recent.publishers >= ${r.breakingMinPublishers}::int
          and (c.severity >= 0.35 or recent.publishers >= ${r.breakingMinPublishers}::int + 2), false) as breaking,
        c.publisher_count >= 2 and c.last_updated_at > ${activeSince} and (c.article_count >= 3 or c.developing_hint) as developing
      from story_cluster c left join recent on recent.id = c.id
      where c.last_updated_at > ${since} and c.score_base is not null
    )
    update story_cluster c set importance_score = s.score,
      status = case when s.breaking then 'BREAKING' when s.developing then 'DEVELOPING' else 'NORMAL' end,
      breaking_since = case when not s.breaking then null
        when c.status = 'BREAKING' and c.breaking_since is not null then c.breaking_since else ${now}::timestamptz end
    from scored s where c.id = s.id
      -- Scores fade a little every run; rewriting every story each time was most of the database's disk writes.
      -- Write only when the score moves noticeably or the status changes.
      and (c.importance_score is null or abs(s.score - c.importance_score) >= ${SCORE_STEP}
        or c.status is distinct from (case when s.breaking then 'BREAKING' when s.developing then 'DEVELOPING' else 'NORMAL' end)
        or (s.breaking and c.breaking_since is null))`;
  await db`
    with scored as (
      select a.id, c.importance_score + 0.3 * n.credibility_weight
        + 0.5 * exp(-greatest(0, extract(epoch from ${now}::timestamptz - a.published_at)::float8 / 3600) / 6) as score
      from story_cluster c join article a on a.story_cluster_id = c.id join news_source n on n.id = a.source_id
      where c.last_updated_at > ${since} and c.score_base is not null
    )
    update article a set importance_score = s.score from scored s
    where a.id = s.id and (a.importance_score is null or abs(s.score - a.importance_score) >= ${SCORE_STEP})`;
}

// ---------------------------------------------------------------- AI summaries

/** Up to 8 reports, one per publisher first (newest), so the model sees the breadth of coverage. */
function pickBriefs(membersAsc: MemberRow[]): ArticleBrief[] {
  const newest = [...membersAsc].reverse();
  const perPublisher = new Map<string, MemberRow>();
  for (const a of newest) if (!perPublisher.has(a.publisher)) perPublisher.set(a.publisher, a);
  const chosen = [...perPublisher.values()];
  for (const a of newest) { if (chosen.length >= 8) break; if (!chosen.includes(a)) chosen.push(a); }
  return chosen.slice(0, 8).map(brief);
}

/** AI summaries for the top stories, labelled AI, validated, regenerated when new reports join. Time- and count-budgeted. */
async function summarizeTopStories(ctx: RunCtx, hardDeadline: number): Promise<number> {
  if (!aiEnabled()) return 0;
  const { db } = ctx;
  const top = await db<ClusterRow[]>`
    select * from story_cluster where last_updated_at > ${ago(36 * HOUR)}
      and (summary_type is distinct from 'AI' or article_count > summary_article_count)
      and article_count > summary_article_count
    order by importance_score desc limit ${config.ai.maxSummariesPerRun}`;
  if (!top.length) return 0;
  const members = await membersOf(db, top.map((c) => c.id));
  let done = 0;
  const queue = [...top];
  const worker = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      if (Date.now() > hardDeadline - 75_000) return; // leave room for a slow model call to finish
      const m = members.get(c.id) ?? [];
      if (!m.length) continue;
      const briefs = pickBriefs(m);
      const insight = validateInsight(await analyzeCluster(briefs), briefs);
      if (!insight) {
        // Record the attempt so the same input is not retried every run.
        await db`update story_cluster set summary_article_count = ${c.article_count} where id = ${c.id}`;
        continue;
      }
      await applyInsight(ctx, c, m, insight);
      done++;
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (done) console.log(`AI summarised ${done} stories`);
  return done;
}

async function applyInsight(ctx: RunCtx, c: ClusterRow, m: MemberRow[], v: ValidatedInsight) {
  const { db } = ctx;
  const kw = joinCsv([...v.keywords, ...v.people, ...v.organizations], 600);
  const country = v.countries[0] ?? c.country;
  const region = v.countries[0] ? navRegionOf(v.countries[0]) : c.region;
  await db`
    update story_cluster set summary = ${v.summary}, summary_type = 'AI', summary_article_count = ${c.article_count},
      summary_generated_at = now(), developing_hint = ${v.developing}, score_base = null,
      primary_category = ${v.primaryCategory ?? c.primary_category}, keywords = ${kw}, country = ${country}, region = ${region}
    where id = ${c.id}`;
  const existing = await db<{ article_id: number; slug: string }[]>`
    select ac.article_id, c.slug from article_category ac join category c on c.id = ac.category_id
    where ac.article_id = any(${m.map((a) => a.id)}::bigint[])`;
  const cats = new Map<number, number[]>();
  for (const a of m) {
    if (v.categories.length) {
      const own = existing.filter((e) => e.article_id === a.id).map((e) => e.slug).slice(0, 1); // keep the feed's own section
      cats.set(a.id, [...new Set([...v.categories, ...own])].map((s) => ctx.categoryIds.get(s)).filter((id): id is number => id != null));
    }
    let aCountry = a.country, aRegion = a.region, aCountries = a.countries;
    if (!aCountry && v.countries.length) { aCountry = v.countries[0]; aRegion = navRegionOf(aCountry); }
    if (v.countries.length) aCountries = [...new Set([...splitCsv(a.countries), ...v.countries])].join(",");
    await db`
      update article set primary_category = ${v.categories.length && v.primaryCategory ? v.primaryCategory : a.primary_category},
        country = ${aCountry}, region = ${aRegion}, countries = ${truncate(aCountries, 200)},
        people = coalesce(people, ${joinCsv(v.people, 500)}), organizations = coalesce(organizations, ${joinCsv(v.organizations, 500)}),
        keywords = ${joinCsv([...splitCsv(a.keywords), ...v.keywords], 600)}, ai_processed = true
      where id = ${a.id}`;
  }
  if (cats.size) await writeCategories(db, cats);
}

// ---------------------------------------------------------------- map markers

const WEATHER = /\b(flood|floods|flooding|storm|cyclone|hurricane|typhoon|heatwave|blizzard|tornado|monsoon|drought)\b/;
const DISASTER = /\b(earthquake|wildfire|wildfires|volcano|eruption|tsunami|landslide)\b/;

/**
 * Country-level news markers (precision COUNTRY, verified=false) placed at the country's label point.
 * Official hazards (EXACT, verified) come only from USGS / GDACS coordinates.
 */
async function rebuildNewsMarkers(db: Sql) {
  const top = await db<Pick<ClusterRow, "id" | "country" | "status" | "publisher_count" | "primary_category" | "primary_headline" | "last_updated_at">[]>`
    select id, country, status, publisher_count, primary_category, primary_headline, last_updated_at
    from story_cluster where last_updated_at > ${ago(48 * HOUR)} order by importance_score desc limit 250`;
  const rows: Record<string, unknown>[] = [];
  let major = 0;
  for (const c of top) {
    const country = byIso(c.country);
    if (!country) continue;
    const types: string[] = [];
    if (c.status === "BREAKING") types.push("BREAKING");
    if (major < 40 && c.publisher_count >= 2) { types.push("MAJOR"); major++; }
    const cat = c.primary_category ?? "";
    if (cat === "business") types.push("ECONOMIC");
    if (cat === "cybersecurity") types.push("CYBER");
    if (!types.length && cat === "environment") {
      const text = c.primary_headline.toLowerCase();
      if (WEATHER.test(text)) types.push("WEATHER");
      else if (DISASTER.test(text)) types.push("DISASTER");
    }
    for (const type of types) {
      rows.push({
        external_key: `cluster:${c.id}:${type}`, title: truncate(c.primary_headline, 590), event_type: type,
        country: country.iso2, latitude: country.lat, longitude: country.lon, location_precision: "COUNTRY",
        verified: false, cluster_id: c.id, severity: c.status, event_time: c.last_updated_at,
      });
    }
  }
  await db.begin(async (tx) => {
    await tx`delete from map_event where cluster_id is not null`;
    if (rows.length) {
      await tx`insert into map_event ${tx(rows, "external_key", "title", "event_type", "country", "latitude", "longitude",
        "location_precision", "verified", "cluster_id", "severity", "event_time")} on conflict (external_key) do nothing`;
    }
    await tx`delete from map_event where cluster_id is null and coalesce(event_time, created_at) < ${ago(7 * 24 * HOUR)}`;
  });
}

// ---------------------------------------------------------------- trending

export interface TopicArticle {
  keywords: string | null; people: string | null; organizations: string | null; countries: string | null;
  publisher: string; story_cluster_id: number | null; primary_category: string | null;
}
export interface Topic { topic: string; category: string | null; score: number; articleCount: number; publisherCount: number }

function topicsOf(a: TopicArticle): Set<string> {
  const all = new Set<string>([...splitCsv(a.keywords), ...splitCsv(a.people), ...splitCsv(a.organizations)]);
  for (const iso of splitCsv(a.countries)) { const c = byIso(iso); if (c) all.add(c.name); }
  // Drop entities that are only a country alias (e.g. "Ukrainian"); the country name covers them.
  return new Set([...all].filter((t) => { const iso = isoForPhrase(t); return !iso || byIso(iso)?.name === t; }));
}

/** Topics mentioned by several independent publishers, boosted when they grow against the 24–72h baseline. */
export function computeTopics(recent: TopicArticle[], baseline: TopicArticle[], minPublishers: number, limit: number): Topic[] {
  const key = (t: string) => normalizeTitle(t);
  const aggs = new Map<string, { labels: Map<string, number>; publishers: Set<string>; stories: Set<number>; categories: Map<string, number>; articles: number }>();
  for (const a of recent) {
    for (const t of topicsOf(a)) {
      const k = key(t);
      if (!k) continue;
      let g = aggs.get(k);
      if (!g) { g = { labels: new Map(), publishers: new Set(), stories: new Set(), categories: new Map(), articles: 0 }; aggs.set(k, g); }
      g.labels.set(t, (g.labels.get(t) ?? 0) + 1);
      g.articles++;
      g.publishers.add(a.publisher);
      if (a.story_cluster_id != null) g.stories.add(a.story_cluster_id);
      if (a.primary_category) g.categories.set(a.primary_category, (g.categories.get(a.primary_category) ?? 0) + 1);
    }
  }
  const base = new Map<string, number>();
  for (const a of baseline) for (const t of topicsOf(a)) base.set(key(t), (base.get(key(t)) ?? 0) + 1);
  const maxEntry = (m: Map<string, number>) => { let b: string | null = null, n = -1; for (const [k, v] of m) if (v > n) { b = k; n = v; } return b; };
  const scored: Topic[] = [];
  for (const [k, g] of aggs) {
    if (g.publishers.size < minPublishers) continue;
    const baselineDaily = (base.get(k) ?? 0) / 2;
    const growth = Math.min(3, (g.articles + 1) / (baselineDaily + 1));
    const score = g.publishers.size * 2 + g.stories.size + Math.log1p(g.articles) + growth;
    scored.push({ topic: maxEntry(g.labels)!, category: maxEntry(g.categories), score: Math.round(score * 100) / 100,
      articleCount: g.articles, publisherCount: g.publishers.size });
  }
  scored.sort((x, y) => y.score - x.score);
  const out: Topic[] = [];
  for (const t of scored) {
    const k = ` ${key(t.topic)} `;
    if (out.some((o) => { const ok = ` ${key(o.topic)} `; return ok.includes(k) || k.includes(ok); })) continue;
    out.push(t);
    if (out.length >= limit) break;
  }
  return out;
}

const TOPIC_COLS = "keywords, people, organizations, countries, publisher, story_cluster_id, primary_category";

async function recalculateTrending(db: Sql) {
  const window = await db<(TopicArticle & { published_at: Date })[]>`
    select ${db.unsafe(TOPIC_COLS)}, published_at from article where published_at > ${ago(72 * HOUR)} and not archived`;
  const cut = Date.now() - 24 * HOUR;
  const topics = computeTopics(window.filter((a) => a.published_at.getTime() > cut), window.filter((a) => a.published_at.getTime() <= cut), 3, 20);
  await db.begin(async (tx) => {
    await tx`delete from trending_topic`;
    if (topics.length) {
      await tx`insert into trending_topic ${tx(topics.map((t) => ({
        topic: truncate(t.topic, 200), category: t.category, score: t.score, article_count: t.articleCount, publisher_count: t.publisherCount,
      })), "topic", "category", "score", "article_count", "publisher_count")}`;
    }
  });
}

async function archive(db: Sql) {
  await db`update article set archived = true where not archived and published_at < ${ago(config.ingestion.archiveAfterDays * 24 * HOUR)}`;
  await db`delete from article where published_at < ${ago(config.ingestion.deleteAfterDays * 24 * HOUR)}`;
  await db`delete from story_cluster c where last_updated_at < ${ago(config.ingestion.deleteAfterDays * 24 * HOUR)}
           and not exists (select 1 from article a where a.story_cluster_id = c.id)`;
  await db`delete from ingestion_run where started_at < ${ago(30 * 24 * HOUR)}`;
  await db`delete from incident where not active and last_seen < ${ago(7 * 24 * HOUR)}`;
  await db`delete from activity where at < ${ago(90 * 24 * HOUR)}`; // the admin activity log keeps 90 days
}

// ---------------------------------------------------------------- run

async function mapLimit<T>(items: T[], limit: number, fn: (t: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (let it = queue.shift(); it !== undefined; it = queue.shift()) await fn(it);
  }));
}

/**
 * One pipeline pass. `budgetMs` is the wall-clock budget of the calling function. Sources are fetched
 * only when their interval has elapsed (or all of them with `all`), so the endpoint can be called often.
 */
export async function runPipeline(opts: { budgetMs: number; all?: boolean; highOnly?: boolean; job?: string }): Promise<RunResult> {
  const started = Date.now();
  const hardDeadline = started + opts.budgetMs;
  const db = sql();
  const holder = randomUUID();
  const result: RunResult = { ran: false, sourcesOk: 0, sourcesFailed: 0, newArticles: 0, newHazards: 0, newIncidents: 0, processed: 0,
    summarized: 0, trending: false, archival: false, ms: 0 };
  if (!(await acquireLock(db, holder, Math.ceil(opts.budgetMs / 1000) + 30))) {
    return { ...result, reason: "another run is in progress", ms: Date.now() - started };
  }
  result.ran = true;
  let runId: number | null = null;
  let message = "";
  try {
    await registerOptionalSources(db);
    const sources = await dueSources(db, { highOnly: !!opts.highOnly, all: !!opts.all });
    const all = await db<SourceHints[]>`select id, category_hint, country_hint, region_hint from news_source`;
    const categories = await db<{ id: number; slug: string }[]>`select id, slug from category`;
    const ctx: RunCtx = { db, sources: new Map(all.map((s) => [s.id, s])), categoryIds: new Map(categories.map((c) => [c.slug, c.id])),
      deadline: hardDeadline - 45_000, llmChecks: 0 };

    const [run] = await db<{ id: number }[]>`
      insert into ingestion_run (job, started_at) values (${opts.job ?? "scheduled"}, now()) returning id`;
    runId = run.id;

    const fetchDeadline = started + Math.min(opts.budgetMs * 0.4, 110_000);
    await mapLimit(sources, config.ingestion.concurrency, async (s) => {
      if (Date.now() > fetchDeadline) return;
      try {
        if (INCIDENT_SOURCE_TYPES.has(s.source_type)) {
          const incidents = await fetchIncidents(s);
          result.newIncidents += await storeIncidents(db, s, incidents);
          await recordSuccess(db, s, incidents.length, null, null);
          result.sourcesOk++;
          return;
        }
        const out = await fetchSource(s);
        const articles = out.items.filter((i) => !i.hazard);
        result.newHazards += await upsertHazards(db, out.items.filter((i) => i.hazard));
        result.newArticles += await storeItems(db, s, articles);
        await recordSuccess(db, s, out.items.length, out.etag, out.lastModified);
        result.sourcesOk++;
      } catch (e) {
        await recordFailure(db, s, e).catch(() => {});
        result.sourcesFailed++;
      }
    });

    // Location alerts go out right after new incidents are stored; a failure here never stops the run.
    await sendLocationAlerts(db).then((n) => { result.pushSent = n; }).catch((e) => console.error("Location alerts failed", e));

    result.processed = await processPending(ctx);
    await rerank(db);
    await rebuildNewsMarkers(db);
    if (Date.now() < hardDeadline - 20_000 && await dueJob(db, "trending", config.schedule.trendingMs)) {
      await recalculateTrending(db);
      result.trending = true;
    }
    if (Date.now() < hardDeadline - 20_000 && await dueJob(db, "archival", config.schedule.archivalMs)) {
      await archive(db);
      result.archival = true;
    }
    result.summarized = await summarizeTopStories(ctx, hardDeadline);
    message = `due=${sources.length} processed=${result.processed} summarized=${result.summarized}`;
  } catch (e) {
    console.error("pipeline error", e);
    message = `processing error: ${e instanceof Error ? e.name + ": " + e.message : String(e)}`;
  } finally {
    if (runId != null) {
      // A run only counts as a successful update when at least one provider actually answered.
      await db`
        update ingestion_run set finished_at = now(), sources_ok = ${result.sourcesOk}, sources_failed = ${result.sourcesFailed},
          new_articles = ${result.newArticles}, success = ${result.sourcesOk > 0}, message = ${truncate(message, 990)}
        where id = ${runId}`.catch(() => {});
    }
    await releaseLock(db, holder).catch(() => {});
  }
  result.ms = Date.now() - started;
  return result;
}
