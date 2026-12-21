import { z } from "zod";
import { sql } from "./db";
import { incidents } from "./incidentQueries";
import { nationalStories } from "./queries";
import { normalizeTitle, plainText, safeHttpUrl } from "./text";
import { config } from "./config";
import { haversineKm, matchAlerts, type Office } from "@/lib/alerts";
import type { Briefing, BriefingDisruption, BriefingLink, BriefingOffice, BriefingWeather } from "@/lib/types";

/*
 * Material for the daily office briefing: current weather and today's forecast from Environment
 * Canada, local headlines naming each office's town, nearby disruptions, and top national stories.
 * Everything is a suggestion; the person writing the email chooses and edits what goes in.
 */

export const BriefingRequest = z.object({
  offices: z.array(z.object({
    id: z.string().max(40),
    name: z.string().max(80),
    city: z.string().max(80).nullish(),
    lat: z.number().finite().min(-90).max(90),
    lon: z.number().finite().min(-180).max(180),
    radiusKm: z.number().finite().min(0.1).max(500),
  })).max(20),
});

// ---------------------------------------------------------------- weather (Environment Canada city pages)

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const en = (v: unknown): unknown => obj(v).en;
const str = (v: unknown, n = 300): string | null => (typeof v === "string" ? plainText(v, n) : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

const weatherCache = new Map<string, { at: number; value: BriefingWeather | null }>();

async function cityPages(lat: number, lon: number, d: number): Promise<{ lat: number; lon: number; p: Json }[]> {
  const url = `https://api.weather.gc.ca/collections/citypageweather-realtime/items?f=json&lang=en&limit=60`
    + `&bbox=${(lon - d).toFixed(3)},${(lat - d * 0.75).toFixed(3)},${(lon + d).toFixed(3)},${(lat + d * 0.75).toFixed(3)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": config.ingestion.userAgent, Accept: "application/geo+json, application/json" },
    signal: AbortSignal.timeout(10_000), cache: "no-store",
  });
  if (!res.ok) throw new Error(`Environment Canada returned ${res.status}`);
  const text = await res.text();
  if (text.length > 8_000_000) throw new Error("Environment Canada response too large");
  const features = (obj(JSON.parse(text)).features as unknown[]) ?? [];
  const out: { lat: number; lon: number; p: Json }[] = [];
  for (const f of Array.isArray(features) ? features : []) {
    const c = obj(obj(f).geometry).coordinates;
    if (Array.isArray(c) && num(c[0]) != null && num(c[1]) != null) out.push({ lon: num(c[0])!, lat: num(c[1])!, p: obj(obj(f).properties) });
  }
  return out.sort((a, b) => haversineKm(lat, lon, a.lat, a.lon) - haversineKm(lat, lon, b.lat, b.lon));
}

export async function weatherAt(lat: number, lon: number, places: string[] = []): Promise<BriefingWeather | null> {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)},${places.join("|").toLowerCase()}`;
  const hit = weatherCache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.value;

  let pages = await cityPages(lat, lon, 0.5);
  if (!pages.length) pages = await cityPages(lat, lon, 1.5);
  if (!pages.length) { weatherCache.set(key, { at: Date.now(), value: null }); return null; }

  // Prefer the forecast page named after the office's town (Mississauga rather than a slightly closer Brampton).
  const wanted = places.map((p) => p.toLowerCase());
  const named = pages.find((x) => {
    const n = String(en(x.p.name) ?? "").toLowerCase();
    return wanted.some((w) => n === w || n.startsWith(`${w} (`) || n.startsWith(`${w} `)) && haversineKm(lat, lon, x.lat, x.lon) <= 40;
  });
  const place = named ?? pages[0];
  // The nearest city page sometimes has no live observation; borrow the closest one that does.
  const observed = pages.find((x) => num(en(obj(obj(x.p.currentConditions).temperature).value)) != null) ?? place;
  const cc = obj(observed.p.currentConditions);
  const wind = obj(cc.wind);
  const forecast = obj(((obj(place.p.forecastGroup).forecasts as unknown[]) ?? [])[0]);
  const warnings: string[] = [];
  for (const w of Array.isArray(place.p.warnings) ? place.p.warnings : []) {
    const t = str(en(obj(w).description), 160) ?? str(en(obj(w).type), 160);
    if (t && !warnings.includes(t)) warnings.push(t);
  }
  const value: BriefingWeather = {
    place: str(en(place.p.name), 120) ?? "Nearest forecast area",
    url: safeHttpUrl(str(en(place.p.url), 500)),
    station: str(en(obj(cc.station).value), 120),
    observedAt: str(en(cc.timestamp), 40),
    temperatureC: num(en(obj(cc.temperature).value)),
    condition: str(en(cc.condition), 80),
    windDir: str(en(obj(wind.direction).value), 8),
    windKmh: num(en(obj(wind.speed).value)),
    gustKmh: num(en(obj(wind.gust).value)),
    forecastPeriod: str(en(obj(forecast.period).textForecastName), 40),
    forecastSummary: str(en(obj(forecast.abbreviatedForecast).textSummary), 120),
    forecastText: str(en(forecast.textSummary), 600),
    warnings,
  };
  if (weatherCache.size > 300) weatherCache.clear();
  weatherCache.set(key, { at: Date.now(), value });
  return value;
}

// ---------------------------------------------------------------- local news

const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const inCanada = (lat: number, lon: number) => lat > 41.5 && lat < 84 && lon > -141.5 && lon < -52;

/** Place names to look for: the office's town (comma-separated alternatives allowed), else its name. */
export function placeKeywords(o: { city?: string | null; name: string }): string[] {
  const raw = (o.city && o.city.trim() ? o.city : o.name).split(/[,;/]/);
  const out: string[] = [];
  for (const r of raw) {
    const k = r.trim().replace(/\s+/g, " ");
    if (k.length >= 3 && k.length <= 40 && !out.some((x) => x.toLowerCase() === k.toLowerCase())) out.push(k);
  }
  return out.slice(0, 4);
}

/** Local headlines for every location in one query (a lateral join per location), not one query each. */
async function localNewsAll(list: { city?: string | null; name: string; lat: number; lon: number }[]): Promise<BriefingLink[][]> {
  const specs = list.map((o, i) => ({ i, pats: placeKeywords(o).map((k) => `%${likeEscape(k)}%`), ca: inCanada(o.lat, o.lon) }))
    .filter((x) => x.pats.length);
  const out: BriefingLink[][] = list.map(() => []);
  if (!specs.length) return out;
  const rows = await sql()<{ i: number; title: string; original_url: string; publisher: string; published_at: Date }[]>`
    select o.i, r.title, r.original_url, r.publisher, r.published_at
    from jsonb_to_recordset(${JSON.stringify(specs)}::text::jsonb) as o(i int, pats text[], ca boolean)
    cross join lateral (
      select a.title, a.original_url, a.publisher, a.published_at
      from article a join news_source s on s.id = a.source_id
      where not a.archived and a.published_at > now() - interval '36 hours'
        and (a.title ilike any(o.pats) or a.description ilike any(o.pats) or s.locality ilike any(o.pats))
        and (not o.ca or s.country = 'CA' or a.country = 'CA')
      order by (a.title ilike any(o.pats)) desc, a.published_at desc
      limit 24) r
    order by o.i`;
  const seen = list.map(() => new Set<string>());
  for (const r of rows) {
    const links = out[r.i], keys = seen[r.i];
    if (links.length >= 8) continue;
    const k = normalizeTitle(r.title);
    const url = safeHttpUrl(r.original_url);
    if (!url || keys.has(k)) continue;
    keys.add(k);
    links.push({ title: r.title, publisher: r.publisher, url, publishedAt: r.published_at.toISOString() });
  }
  return out;
}

// ---------------------------------------------------------------- disruptions

const DISRUPTIVE = /\b(clos(ed|ure|ures|ing)|lane|lanes|detour|road work|roadwork|construction|strike|lockout|outage|power|evacuat\w*|shut ?down|water main|delay\w*|cancel\w*|transit|fermeture|fermé\w*|grève|panne|entrave\w*|travaux|détour)\b/i;

function disruptionsFor(o: Office, all: Awaited<ReturnType<typeof incidents>>["incidents"], news: BriefingLink[]): BriefingDisruption[] {
  const list: BriefingDisruption[] = [];
  const alerts = matchAlerts([o], all, 2)
    .filter((a) => a.incident.kind !== "POLICE" || a.incident.severity >= 3)
    .sort((a, b) => b.incident.severity - a.incident.severity || a.distanceKm - b.distanceKm);
  const seen = new Set<string>();
  for (const a of alerts) {
    const i = a.incident;
    const text = i.kind === "WEATHER" ? i.title : `${i.title}${i.area ? ` – ${i.area}` : ""}`;
    const k = text.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    list.push({ text, kind: i.kind, severity: i.severity, publisher: i.publisher, url: i.url, distanceKm: a.inside ? 0 : Math.round(a.distanceKm * 10) / 10 });
    if (list.length >= 6) break;
  }
  for (const n of news) {
    if (!DISRUPTIVE.test(n.title)) continue;
    list.push({ text: n.title, kind: "NEWS", severity: 2, publisher: n.publisher, url: n.url, distanceKm: null });
    if (list.length >= 9) break;
  }
  return list;
}

// ---------------------------------------------------------------- assembly

const ROAD_SOURCES = new Set(["City of Toronto", "Region of Waterloo", "City of Cambridge", "City of Brampton", "DriveBC"]);

export async function briefing(input: z.infer<typeof BriefingRequest>): Promise<Briefing> {
  const offices: Office[] = input.offices.map((o) => ({ id: o.id, name: o.name, address: null, city: o.city ?? null, lat: o.lat, lon: o.lon, radiusKm: o.radiusKm }));
  const [feed, national] = await Promise.all([
    offices.length ? incidents(0) : Promise.resolve({ incidents: [], sources: [] } as unknown as Awaited<ReturnType<typeof incidents>>),
    nationalStories("CA", 24, 10).catch(() => []),
  ]);
  const [weathers, newsAll] = await Promise.all([
    Promise.all(offices.map((o) => weatherAt(o.lat, o.lon, placeKeywords(o))
      .catch((e) => { console.warn("briefing weather failed", e instanceof Error ? e.message : e); return null; }))),
    localNewsAll(offices),
  ]);
  const perOffice: BriefingOffice[] = offices.map((o, i) =>
    ({ id: o.id, weather: weathers[i], news: newsAll[i], disruptions: disruptionsFor(o, feed.incidents, newsAll[i]) }));
  return {
    generatedAt: new Date().toISOString(),
    offices: perOffice,
    roadSources: (feed.sources ?? []).filter((s) => ROAD_SOURCES.has(s.name) && s.healthy).map((s) => s.name),
    national: national.flatMap((s) => {
      const url = s.lead?.url ? safeHttpUrl(s.lead.url) : null;
      return url ? [{ title: s.headline, publisher: s.lead?.publisher ?? s.publishers[0] ?? "", url, publishedAt: s.lastUpdatedAt }] : [];
    }),
  };
}
