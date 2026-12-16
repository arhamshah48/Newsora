import { XMLParser } from "fast-xml-parser";
import { config } from "./config";

/** A provider item before sanitisation and deduplication. Hazards come only from official feeds with real coordinates. */
export interface Hazard { type: "DISASTER" | "WEATHER"; severity: string | null; lat: number; lon: number; label: string }
export interface FetchedItem {
  externalId: string; title: string; description: string | null; url: string | null; imageUrl: string | null;
  publishedAt: Date | null; publisher: string; hazard: Hazard | null;
}
export interface FetchOutcome { items: FetchedItem[]; notModified: boolean; etag: string | null; lastModified: string | null }
export interface SourceRow {
  id: number; name: string; feed_url: string; source_type: string; etag: string | null; last_modified: string | null;
}

export class ProviderError extends Error {
  constructor(message: string, public retryAfterSec: number | null = null) { super(message); }
}

const ACCEPT = "application/rss+xml, application/atom+xml, application/xml, application/json, text/xml;q=0.9, */*;q=0.5";

interface HttpResponse { status: number; body: Buffer; etag: string | null; lastModified: string | null }

/** GET with timeout, size cap, conditional request, retry with backoff for 5xx/network errors, Retry-After on 429/503. */
export async function httpGet(url: string, opts: { etag?: string | null; lastModified?: string | null; headers?: Record<string, string>; maxBytes?: number } = {}): Promise<HttpResponse> {
  const u = new URL(url);
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new ProviderError("Unsupported URL scheme");
  let last: ProviderError | null = null;
  for (let attempt = 1; attempt <= config.ingestion.maxRetries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), config.ingestion.timeoutMs);
    try {
      const headers: Record<string, string> = { "User-Agent": config.ingestion.userAgent, Accept: ACCEPT, ...(opts.headers ?? {}) };
      if (opts.etag) headers["If-None-Match"] = opts.etag;
      if (opts.lastModified) headers["If-Modified-Since"] = opts.lastModified;
      const res = await fetch(url, { headers, signal: ctrl.signal, redirect: "follow", cache: "no-store" });
      if (res.status === 304) return { status: 304, body: Buffer.alloc(0), etag: opts.etag ?? null, lastModified: opts.lastModified ?? null };
      if (res.status === 429 || res.status === 503) {
        await res.body?.cancel();
        const ra = Number(res.headers.get("retry-after"));
        throw new ProviderError(`HTTP ${res.status} (rate limited)`, Number.isFinite(ra) && ra > 0 ? Math.min(ra, 6 * 3600) : 600);
      }
      if (res.status >= 400) {
        await res.body?.cancel();
        const err = new ProviderError(`HTTP ${res.status}`);
        if (res.status < 500) throw err; // client errors are not retried
        last = err;
      } else {
        const body = await readCapped(res, opts.maxBytes ?? config.ingestion.maxResponseBytes);
        return { status: res.status, body, etag: res.headers.get("etag"), lastModified: res.headers.get("last-modified") };
      }
    } catch (e) {
      if (e instanceof ProviderError) {
        if (e.retryAfterSec != null || /^HTTP 4/.test(e.message) || e.message.startsWith("Response exceeds")) throw e;
        last = e;
      } else {
        const name = (e as Error)?.name === "AbortError" ? "timeout" : ((e as Error)?.cause as Error)?.message ?? (e as Error)?.message ?? "error";
        last = new ProviderError(`Network error: ${String(name).slice(0, 160)}`);
      }
    } finally {
      clearTimeout(timer);
    }
    if (attempt < config.ingestion.maxRetries) await new Promise((r) => setTimeout(r, 500 * 2 ** (attempt - 1)));
  }
  throw last ?? new ProviderError("Unknown fetch failure");
}

async function readCapped(res: Response, max: number): Promise<Buffer> {
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) { await reader.cancel(); throw new ProviderError(`Response exceeds ${max} bytes`); }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

// ---------------------------------------------------------------- XML (RSS / Atom / GDACS)

const ARRAYS = new Set(["item", "entry", "link", "media:content", "media:thumbnail", "enclosure", "media:group"]);
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
  htmlEntities: false,
  isArray: (name) => ARRAYS.has(name),
});

/**
 * Parses XML from an untrusted feed. A DOCTYPE with an internal subset (where entity definitions live)
 * is rejected outright, so external-entity and entity-expansion attacks cannot reach the parser.
 */
export function parseXml(body: Buffer | string): Record<string, unknown> {
  let xml = typeof body === "string" ? body : body.toString("utf8");
  const doctype = /<!DOCTYPE[^>[]*(\[[\s\S]*?\])?\s*>/i.exec(xml);
  if (doctype) {
    if (doctype[1]) throw new ProviderError("Invalid feed: DOCTYPE not allowed");
    xml = xml.replace(doctype[0], "");
  }
  if (/<!ENTITY/i.test(xml)) throw new ProviderError("Invalid feed: entity declarations not allowed");
  try {
    return parser.parse(xml) as Record<string, unknown>;
  } catch (e) {
    throw new ProviderError(`Invalid feed: ${(e as Error).message?.slice(0, 80)}`);
  }
}

type Node = Record<string, unknown>;
const asArr = <T = Node>(v: unknown): T[] => (v == null ? [] : Array.isArray(v) ? (v as T[]) : [v as T]);
function txt(v: unknown): string | null {
  if (v == null) return null;
  if (typeof v === "string" || typeof v === "number") return String(v).trim() || null;
  if (Array.isArray(v)) return txt(v[0]);
  if (typeof v === "object") return txt((v as Node)["#text"]);
  return null;
}
const attr = (n: unknown, a: string) => (n && typeof n === "object" ? (txt((n as Node)[`@_${a}`]) ?? null) : null);
function parseDate(s: string | null): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isImage(el: unknown) {
  const medium = attr(el, "medium"), type = attr(el, "type");
  return medium === "image" || (type?.startsWith("image/") ?? false) || (medium == null && type == null);
}

function findImage(item: Node, descriptionHtml: string | null): string | null {
  let best: string | null = null, bestWidth = -1;
  const consider = (el: unknown) => {
    const url = attr(el, "url");
    const w = Number(attr(el, "width") ?? 0) || 0;
    if (url && w >= bestWidth) { best = url; bestWidth = w; }
  };
  for (const t of asArr(item["media:thumbnail"])) consider(t);
  for (const c of asArr(item["media:content"])) if (isImage(c)) consider(c);
  for (const g of asArr(item["media:group"])) {
    for (const t of asArr(g["media:thumbnail"])) consider(t);
    for (const c of asArr(g["media:content"])) if (isImage(c)) consider(c);
  }
  if (best) return best;
  for (const enc of asArr(item.enclosure)) if (attr(enc, "type")?.startsWith("image/") && attr(enc, "url")) return attr(enc, "url");
  const m = descriptionHtml ? /<img[^>]+src=["']([^"']+)["']/i.exec(descriptionHtml) : null;
  return m ? m[1] : null;
}

/** RSS 0.9x/1.0/2.0 and Atom feeds published by news organisations for syndication. */
export function parseFeed(body: Buffer | string, publisher: string, maxItems = config.ingestion.maxItemsPerFeed): FetchedItem[] {
  const doc = parseXml(body);
  const rss = doc.rss as Node | undefined;
  const rdf = doc["rdf:RDF"] as Node | undefined;
  const atom = doc.feed as Node | undefined;
  const out: FetchedItem[] = [];
  if (rss || rdf) {
    const items = asArr(rss ? (rss.channel as Node)?.item : rdf!.item);
    for (const it of items) {
      if (out.length >= maxItems) break;
      const title = txt(it.title);
      const link = txt(it.link) ?? attr(asArr(it.link)[0], "href");
      if (!title || !link) continue;
      const description = txt(it.description) ?? txt(it["content:encoded"]);
      const guid = txt(it.guid);
      out.push({
        externalId: guid || link, title, description, url: link, imageUrl: findImage(it, description),
        publishedAt: parseDate(txt(it.pubDate) ?? txt(it["dc:date"])), publisher, hazard: null,
      });
    }
  } else if (atom) {
    for (const e of asArr(atom.entry)) {
      if (out.length >= maxItems) break;
      const title = txt(e.title);
      const links = asArr(e.link);
      const alt = links.find((l) => !attr(l, "rel") || attr(l, "rel") === "alternate") ?? links[0];
      const link = attr(alt, "href") ?? txt(alt);
      if (!title || !link) continue;
      const description = txt(e.summary) ?? txt(e.content);
      out.push({
        externalId: txt(e.id) || link, title, description, url: link, imageUrl: findImage(e, description),
        publishedAt: parseDate(txt(e.published) ?? txt(e.updated)), publisher, hazard: null,
      });
    }
  } else {
    throw new ProviderError("Invalid feed: not RSS or Atom");
  }
  return out;
}

const GDACS_KIND: Record<string, ["DISASTER" | "WEATHER", string]> = {
  TC: ["WEATHER", "Tropical cyclone"], FL: ["WEATHER", "Flood"], DR: ["WEATHER", "Drought"],
  VO: ["DISASTER", "Volcano"], WF: ["DISASTER", "Wildfire"], TS: ["DISASTER", "Tsunami"],
};

/** GDACS RSS. Earthquakes are skipped (USGS supplies them). */
export function parseGdacs(body: Buffer | string): FetchedItem[] {
  const doc = parseXml(body);
  const items = asArr(((doc.rss as Node)?.channel as Node)?.item);
  const out: FetchedItem[] = [];
  for (const it of items) {
    const type = txt(it["gdacs:eventtype"]);
    if (!type || type === "EQ") continue;
    const lat = Number(txt(it["geo:lat"]) ?? (it["geo:Point"] as Node)?.["geo:lat"]);
    const lon = Number(txt(it["geo:long"]) ?? (it["geo:Point"] as Node)?.["geo:long"]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const [kind, label] = GDACS_KIND[type] ?? ["DISASTER", "Disaster"];
    const link = txt(it.link);
    const alert = txt(it["gdacs:alertlevel"]);
    out.push({
      externalId: `gdacs:${txt(it.guid) ?? link}`, title: txt(it.title) ?? label, description: txt(it.description), url: link,
      imageUrl: null, publishedAt: parseDate(txt(it.pubDate)), publisher: "GDACS",
      hazard: { type: kind, severity: alert ? alert.toLowerCase() : null, lat, lon, label },
    });
  }
  return out;
}

// ---------------------------------------------------------------- JSON providers

const GDELT_PUBLISHERS: Record<string, string> = {
  "reuters.com": "Reuters", "apnews.com": "Associated Press", "bbc.com": "BBC News", "bbc.co.uk": "BBC News",
  "cnn.com": "CNN", "aljazeera.com": "Al Jazeera", "theguardian.com": "The Guardian", "nytimes.com": "The New York Times",
  "washingtonpost.com": "The Washington Post", "bloomberg.com": "Bloomberg", "cnbc.com": "CNBC", "ft.com": "Financial Times",
  "cbc.ca": "CBC News", "ctvnews.ca": "CTV News", "globalnews.ca": "Global News", "thehindu.com": "The Hindu",
  "indianexpress.com": "The Indian Express", "hindustantimes.com": "Hindustan Times", "ndtv.com": "NDTV",
};

function json(body: Buffer, what: string): Node {
  try { return JSON.parse(body.toString("utf8")) as Node; } catch { throw new ProviderError(`${what} returned a non-JSON response`); }
}

/** GDELT DOC 2.0 API: headline metadata only (title, link, domain, time). */
export function parseGdelt(body: Buffer): FetchedItem[] {
  const out: FetchedItem[] = [];
  for (const a of asArr(json(body, "GDELT").articles)) {
    const url = typeof a.url === "string" ? a.url : null;
    const title = typeof a.title === "string" ? a.title : null;
    if (!url || !title || (typeof a.language === "string" && a.language.toLowerCase() !== "english")) continue;
    const domain = String(a.domain ?? "").toLowerCase().replace(/^www\./, "");
    const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(String(a.seendate ?? ""));
    const seen = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])) : null;
    const image = typeof a.socialimage === "string" && a.socialimage.trim() ? a.socialimage : null;
    out.push({ externalId: url, title, description: null, url, imageUrl: image, publishedAt: seen, publisher: GDELT_PUBLISHERS[domain] ?? domain, hazard: null });
  }
  return out;
}

/** USGS real-time earthquake GeoJSON (public domain), with exact epicentre coordinates. */
export function parseUsgs(body: Buffer): FetchedItem[] {
  const out: FetchedItem[] = [];
  for (const f of asArr(json(body, "USGS").features)) {
    const p = (f.properties ?? {}) as Node;
    const coords = ((f.geometry as Node)?.coordinates ?? []) as number[];
    if (coords.length < 2 || typeof p.mag !== "number") continue;
    const mag = p.mag;
    const severity = mag >= 7 ? "red" : mag >= 6 ? "orange" : mag >= 5 ? "yellow" : "green";
    out.push({
      externalId: `usgs:${f.id}`, title: typeof p.title === "string" ? p.title : `M ${mag} earthquake`, description: null,
      url: typeof p.url === "string" ? p.url : null, imageUrl: null, publishedAt: typeof p.time === "number" ? new Date(p.time) : null,
      publisher: "USGS", hazard: { type: "DISASTER", severity, lat: coords[1], lon: coords[0], label: "Earthquake" },
    });
  }
  return out;
}

export function parseNewsApi(body: Buffer, fallbackPublisher: string): FetchedItem[] {
  const root = json(body, "NewsAPI");
  if (root.status !== "ok") throw new ProviderError(`NewsAPI error: ${String(root.code ?? "unknown").slice(0, 60)}`);
  const out: FetchedItem[] = [];
  for (const a of asArr(root.articles)) {
    const url = typeof a.url === "string" ? a.url : null;
    const title = typeof a.title === "string" ? a.title : null;
    if (!url || !title || title === "[Removed]") continue;
    out.push({
      externalId: url, title, description: typeof a.description === "string" ? a.description : null, url,
      imageUrl: typeof a.urlToImage === "string" ? a.urlToImage : null, publishedAt: parseDate(typeof a.publishedAt === "string" ? a.publishedAt : null),
      publisher: typeof (a.source as Node)?.name === "string" ? String((a.source as Node).name) : fallbackPublisher, hazard: null,
    });
  }
  return out;
}

/** Fetches one source with the parser for its type. */
export async function fetchSource(s: SourceRow): Promise<FetchOutcome> {
  switch (s.source_type) {
    case "RSS": {
      const r = await httpGet(s.feed_url, { etag: s.etag, lastModified: s.last_modified });
      if (r.status === 304) return { items: [], notModified: true, etag: s.etag, lastModified: s.last_modified };
      return { items: parseFeed(r.body, s.name), notModified: false, etag: r.etag, lastModified: r.lastModified };
    }
    case "GDACS": {
      const r = await httpGet(s.feed_url, { etag: s.etag, lastModified: s.last_modified });
      if (r.status === 304) return { items: [], notModified: true, etag: s.etag, lastModified: s.last_modified };
      return { items: parseGdacs(r.body), notModified: false, etag: r.etag, lastModified: r.lastModified };
    }
    case "USGS": {
      const r = await httpGet(s.feed_url, { etag: s.etag, lastModified: s.last_modified });
      if (r.status === 304) return { items: [], notModified: true, etag: s.etag, lastModified: s.last_modified };
      return { items: parseUsgs(r.body), notModified: false, etag: r.etag, lastModified: r.lastModified };
    }
    case "GDELT": {
      const r = await httpGet(s.feed_url);
      return { items: parseGdelt(r.body), notModified: false, etag: null, lastModified: null };
    }
    case "NEWSAPI": {
      if (!config.providers.newsApiKey) throw new ProviderError("NEWSAPI_KEY not configured");
      const r = await httpGet(s.feed_url, { headers: { "X-Api-Key": config.providers.newsApiKey } });
      return { items: parseNewsApi(r.body, s.name), notModified: false, etag: null, lastModified: null };
    }
    default:
      throw new ProviderError(`Unsupported source type ${s.source_type}`);
  }
}
