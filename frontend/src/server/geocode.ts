import { config } from "./config";
import { plainText } from "./text";
import type { GeocodeResult } from "@/lib/types";

/*
 * Address lookup. OpenStreetMap is missing many house numbers in Canada and the US, so two government services fill
 * in: Natural Resources Canada's Geolocation service (civic addresses interpolated along the National Road Network;
 * Open Government Licence - Canada) and the US Census Bureau's geocoder (TIGER address ranges; public domain).
 * Both are free and need no key. Full searches ask all of them at once; suggestions ask Photon, plus the
 * government services once the text starts with a house number.
 *
 * Nominatim, used for full searches only (its policy forbids search-as-you-type).
 * Its usage policy allows light use like this: at most one request per second, an identifying
 * User-Agent, and cached results. Calls are serialised per server instance to honour the limit.
 */
const cache = new Map<string, { at: number; results: GeocodeResult[] }>();
let chain: Promise<unknown> = Promise.resolve();
let lastCall = 0;

async function nominatim(query: string): Promise<GeocodeResult[]> {
  const key = query.toLowerCase().replace(/\s+/g, " ");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 24 * 3600_000) return hit.results;
  const run = chain.then(async () => {
    const wait = lastCall + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", query);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "5");
    url.searchParams.set("countrycodes", "ca,us");
    url.searchParams.set("addressdetails", "1");
    const res = await fetch(url, {
      headers: { "User-Agent": config.ingestion.userAgent, Accept: "application/json", "Accept-Language": "en" },
      signal: AbortSignal.timeout(8000), cache: "no-store",
    });
    if (!res.ok) throw new Error(`Address lookup failed (${res.status})`);
    const body = (await res.json()) as { display_name?: unknown; lat?: unknown; lon?: unknown; address?: Record<string, unknown> }[];
    const results: GeocodeResult[] = [];
    for (const r of Array.isArray(body) ? body : []) {
      const lat = Number(r.lat), lon = Number(r.lon);
      const label = typeof r.display_name === "string" ? plainText(r.display_name, 200) : null;
      const a = r.address && typeof r.address === "object" ? r.address : {};
      const place = [a.city, a.town, a.village, a.municipality, a.suburb].find((v) => typeof v === "string") as string | undefined;
      const city = place ? plainText(place, 80) : null;
      if (label && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) results.push({ label, lat, lon, city });
    }
    if (cache.size > 500) cache.clear();
    cache.set(key, { at: Date.now(), results });
    return results;
  });
  chain = run.catch(() => {});
  return run;
}

/*
 * Suggestions while someone types, through Photon (photon.komoot.io): an OpenStreetMap address search built for
 * search-as-you-type, free for fair use. Limited to Canada and the US like the full search. Results are cached for a
 * day per query, so retyping the same text, or many people typing the same street, costs one request.
 */
const suggestCache = new Map<string, { at: number; results: GeocodeResult[] }>();

async function photon(query: string): Promise<GeocodeResult[]> {
  const key = query.toLowerCase().replace(/\s+/g, " ");
  const hit = suggestCache.get(key);
  if (hit && Date.now() - hit.at < 24 * 3600_000) return hit.results;
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "8");
  url.searchParams.set("lang", "en");
  url.searchParams.set("bbox", "-170,18,-52,84");
  const res = await fetch(url, {
    headers: { "User-Agent": config.ingestion.userAgent, Accept: "application/json" },
    signal: AbortSignal.timeout(5000), cache: "no-store",
  });
  if (!res.ok) throw new Error(`Address suggestions failed (${res.status})`);
  const body = (await res.json()) as { features?: { geometry?: { coordinates?: unknown }; properties?: Record<string, unknown> }[] };
  const results: GeocodeResult[] = [];
  const seen = new Set<string>();
  for (const f of Array.isArray(body?.features) ? body.features : []) {
    const p = f.properties ?? {};
    const cc = typeof p.countrycode === "string" ? p.countrycode.toUpperCase() : "";
    if (cc !== "CA" && cc !== "US") continue;
    const coords = Array.isArray(f.geometry?.coordinates) ? f.geometry!.coordinates as unknown[] : [];
    const lon = Number(coords[0]), lat = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const s = (k: string) => (typeof p[k] === "string" && p[k] ? plainText(p[k] as string, 120) : null);
    const street = s("street"), num = s("housenumber"), name = s("name");
    const address = num && street ? `${num} ${street}` : null;
    // A named place (a shop, a school) keeps its street address, so the match is clear.
    const first = address ? (name && name !== address ? `${name}, ${address}` : address) : name ?? street;
    const city = s("city") ?? s("town") ?? s("village") ?? s("district");
    const parts = [first, city, s("state"), s("postcode"), s("country")].filter(Boolean) as string[];
    const label = [...new Set(parts)].join(", ").slice(0, 200);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    results.push({ label, lat, lon, city });
    if (results.length >= 6) break;
  }
  if (suggestCache.size > 2000) suggestCache.clear();
  suggestCache.set(key, { at: Date.now(), results });
  return results;
}

const ABBR: Record<string, string> = {
  st: "Street", rd: "Road", ave: "Avenue", av: "Avenue", dr: "Drive", blvd: "Boulevard", cres: "Crescent", cr: "Crescent",
  crt: "Court", ct: "Court", pl: "Place", ln: "Lane", trl: "Trail", pkwy: "Parkway", hwy: "Highway", cir: "Circle",
  sq: "Square", terr: "Terrace", gdns: "Gardens", e: "East", w: "West", n: "North", s: "South",
};
/** "25 Gibson Ave W" → "25 Gibson Avenue West": the government services match full street words more reliably. */
const expand = (q: string) => q.replace(/\b([A-Za-z]{1,4})\.?(?=[\s,]|$)/g, (m, w: string) => ABBR[w.toLowerCase()] ?? m);
const houseNumber = (q: string) => /^\s*(\d+[A-Za-z]?)\b/.exec(q)?.[1] ?? null;
const titleCase = (t: string) => t.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
const okPoint = (lat: number, lon: number) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

const govCache = new Map<string, { at: number; results: GeocodeResult[] }>();
async function remember(key: string, load: () => Promise<GeocodeResult[]>): Promise<GeocodeResult[]> {
  const hit = govCache.get(key);
  if (hit && Date.now() - hit.at < 24 * 3600_000) return hit.results;
  const results = await load();
  if (govCache.size > 2000) govCache.clear();
  govCache.set(key, { at: Date.now(), results });
  return results;
}

/** Natural Resources Canada: street matches only (its place names and route crossings are too loose for addresses). */
function nrcan(query: string): Promise<GeocodeResult[]> {
  const q = expand(query);
  return remember(`ca:${q.toLowerCase()}`, async () => {
    const url = new URL("https://geolocator.api.geo.ca/geolocation/en/locate");
    url.searchParams.set("q", q);
    const res = await fetch(url, { headers: { "User-Agent": config.ingestion.userAgent, Accept: "application/json" }, signal: AbortSignal.timeout(5000), cache: "no-store" });
    if (!res.ok) throw new Error(`Canadian address lookup failed (${res.status})`);
    const body = (await res.json()) as unknown;
    const num = houseNumber(query);
    const out: GeocodeResult[] = [];
    for (const r of Array.isArray(body) ? body as Record<string, unknown>[] : []) {
      if (typeof r.type !== "string" || !r.type.endsWith(".Street") || typeof r.title !== "string") continue;
      const exact = r.qualifier === "INTERPOLATED_POSITION";
      if (!exact && !num) continue; // a whole street is only useful as a fallback for a numbered address
      const c = (r.geometry as { coordinates?: unknown[] } | undefined)?.coordinates ?? [];
      const lon = Number(c[0]), lat = Number(c[1]);
      if (!okPoint(lat, lon)) continue;
      // "100 Queen Street West, City Of Toronto, Ontario"
      const parts = (plainText(r.title, 200) ?? "").split(",").map((s) => s.trim());
      const city = parts[1] ? parts[1].replace(/^(City|Town|Township|Municipality|Village|District|County|Region) Of /i, "") : null;
      const label = [parts[0], city, ...parts.slice(2), "Canada"].filter(Boolean).join(", ");
      out.push({ label, lat, lon, city, ...(exact ? {} : { approx: true }) });
      if (out.length >= 3) break;
    }
    return out;
  });
}

/** US Census Bureau: numbered street addresses only. */
function census(query: string): Promise<GeocodeResult[]> {
  if (!houseNumber(query)) return Promise.resolve([]);
  return remember(`us:${query.toLowerCase()}`, async () => {
    const url = new URL("https://geocoding.geo.census.gov/geocoder/locations/onelineaddress");
    url.searchParams.set("address", query);
    url.searchParams.set("benchmark", "Public_AR_Current");
    url.searchParams.set("format", "json");
    const res = await fetch(url, { headers: { "User-Agent": config.ingestion.userAgent, Accept: "application/json" }, signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!res.ok) throw new Error(`US address lookup failed (${res.status})`);
    const body = (await res.json()) as { result?: { addressMatches?: { matchedAddress?: unknown; coordinates?: { x?: unknown; y?: unknown }; addressComponents?: { city?: unknown } }[] } };
    const out: GeocodeResult[] = [];
    for (const m of body.result?.addressMatches ?? []) {
      const lat = Number(m.coordinates?.y), lon = Number(m.coordinates?.x);
      if (typeof m.matchedAddress !== "string" || !okPoint(lat, lon)) continue;
      // "1600 PENNSYLVANIA AVE NW, WASHINGTON, DC, 20500"
      const [street, town, state, zip] = (plainText(m.matchedAddress, 200) ?? "").split(",").map((s) => s.trim());
      const label = [titleCase(street ?? ""), town && titleCase(town), state, zip, "United States"].filter(Boolean).join(", ");
      out.push({ label, lat, lon, city: typeof m.addressComponents?.city === "string" ? titleCase(m.addressComponents.city) : null });
      if (out.length >= 3) break;
    }
    return out;
  });
}

const words = (t: string) => expand(t).toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter((w) => w.length >= 3 || /^\d/.test(w));

/**
 * Merges the services' answers, best first: a result scores for carrying the typed house number and for each typed
 * word it contains (street, town), so "1 Infinite Loop Cupertino" puts Cupertino above another town's "1 ... Loop".
 * Streets found without the number go last. Repeats (same label, or the same number within about 40 m) are dropped.
 */
function merge(query: string, lists: GeocodeResult[][], limit: number): GeocodeResult[] {
  const num = houseNumber(query)?.toLowerCase();
  const typed = words(query).filter((w) => w !== num);
  const score = (r: GeocodeResult) => {
    const have = new Set(words(r.label));
    const hits = typed.filter((w) => have.has(w)).length / Math.max(1, typed.length);
    const numHit = num && !r.approx && houseNumber(r.label)?.toLowerCase() === num ? 1 : 0;
    return (r.approx ? -2 : 0) + numHit + hits * 2;
  };
  const scored = lists.flat().map((r, i) => ({ r, s: score(r), i, hits: typed.filter((w) => words(r.label).includes(w)).length }));
  // A result needs at least half the typed words (otherwise it is a different place that only shares the number or
  // a word), and streets without the number are dropped once the exact address has been found.
  const exact = scored.some((x) => !x.r.approx && num && houseNumber(x.r.label)?.toLowerCase() === num && x.hits * 2 >= typed.length);
  const fitting = scored.filter((x) => !typed.length || (x.hits * 2 >= typed.length && !(x.r.approx && exact)));
  const ranked = (fitting.length ? fitting : scored).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.r);
  // "100 Queen St W" and "100 Queen Street West" are the same address.
  const key = (r: GeocodeResult) => expand(r.label.split(",")[0] ?? "").toLowerCase().replace(/\s+/g, " ");
  const out: GeocodeResult[] = [];
  for (const r of ranked) {
    const dup = out.some((o) => o.label.toLowerCase() === r.label.toLowerCase()
      || (key(o) === key(r) && Math.abs(o.lat - r.lat) < 0.003 && Math.abs(o.lon - r.lon) < 0.004)
      || (Math.abs(o.lat - r.lat) < 0.0004 && Math.abs(o.lon - r.lon) < 0.0005 && houseNumber(o.label) === houseNumber(r.label)));
    if (!dup) out.push(r);
    if (out.length >= limit) break;
  }
  return out;
}

/** A lookup that gives up waiting after `ms` (the request itself carries on and fills the cache for next time). */
function within(call: Promise<GeocodeResult[]>, ms: number): Promise<GeocodeResult[]> {
  let t: ReturnType<typeof setTimeout>;
  const late = new Promise<GeocodeResult[]>((_, reject) => { t = setTimeout(() => reject(new Error("Address lookup took too long")), ms); });
  return Promise.race([call, late]).finally(() => clearTimeout(t));
}

/** Runs the lookups side by side; fails only if every one of them failed. */
async function gather(query: string, calls: Promise<GeocodeResult[]>[], limit: number): Promise<GeocodeResult[]> {
  const settled = await Promise.allSettled(calls);
  const ok = settled.filter((s): s is PromiseFulfilledResult<GeocodeResult[]> => s.status === "fulfilled").map((s) => s.value);
  if (!ok.length) throw (settled[0] as PromiseRejectedResult).reason;
  return merge(query, ok, limit);
}

/** The full search (Enter or Go): every service. */
export function geocode(query: string): Promise<GeocodeResult[]> {
  return gather(query, [census(query), nrcan(query), nominatim(query), photon(query)].map((c) => within(c, 8000)), 6);
}

/** Suggestions while typing: Photon, and the government services once the text starts with a house number. */
export function suggest(query: string): Promise<GeocodeResult[]> {
  const numbered = !!houseNumber(query) && /[A-Za-z]{3}/.test(query);
  // Suggestions must keep up with typing: no service is waited on for more than 2.5 seconds.
  const calls = numbered ? [census(query), nrcan(query), photon(query)] : [photon(query)];
  return gather(query, calls.map((c) => within(c, 2500)), 6);
}
