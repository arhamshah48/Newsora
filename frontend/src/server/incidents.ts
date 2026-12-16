import type { Sql } from "./db";
import { httpGet, ProviderError, type SourceRow } from "./providers";
import { plainText, safeHttpUrl, truncate } from "./text";

/*
 * Located incidents from official open-data feeds. Every feed here publishes what is active right now,
 * with real coordinates, so each successful fetch replaces that source's active set.
 * Feed contents are untrusted: every string is reduced to plain text and every number is range-checked.
 */

export const INCIDENT_SOURCE_TYPES = new Set(["TPS_C4S", "ECCC_ALERTS", "OPEN511", "TORONTO_ROADS"]);

export type IncidentKind = "POLICE" | "WEATHER" | "ROAD";
type Geometry = { type: "Polygon" | "MultiPolygon" | "LineString"; coordinates: unknown };

export interface IncidentItem {
  key: string; kind: IncidentKind; subtype: string | null; title: string; description: string | null;
  severity: 1 | 2 | 3 | 4; lat: number; lon: number; geometry: Geometry | null; area: string | null;
  province: string | null; url: string | null; startsAt: Date | null; endsAt: Date | null; updatedAt: Date | null;
}

type Node = Record<string, unknown>;
const str = (v: unknown, max: number) => (typeof v === "string" || typeof v === "number" ? plainText(String(v), max) : null);
const date = (v: unknown): Date | null => {
  if (v == null || v === "") return null;
  const d = typeof v === "number" || /^\d{10,13}$/.test(String(v)) ? new Date(Number(v)) : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
};
const okLat = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 90;
const okLon = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 180;
const titleCase = (s: string) => s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\bW\/\b/g, "w/");

function parseJson(body: Buffer, what: string): Node {
  try { return JSON.parse(body.toString("utf8")) as Node; } catch { throw new ProviderError(`Invalid ${what} JSON`); }
}

// ---------------------------------------------------------------- geometry helpers

type Ring = [number, number][];

/** Keeps at most `max` points of a ring (always the first and last), rounded to ~10 m, all coordinates validated. */
function thin(ring: unknown, max: number): Ring | null {
  if (!Array.isArray(ring)) return null;
  const pts = ring.filter((p): p is [number, number] => Array.isArray(p) && okLon(p[0]) && okLat(p[1]));
  if (pts.length < 2) return null;
  const step = Math.max(1, Math.ceil(pts.length / max));
  const out: Ring = [];
  for (let i = 0; i < pts.length; i += step) out.push([+pts[i][0].toFixed(4), +pts[i][1].toFixed(4)]);
  const last = pts[pts.length - 1];
  const tail = out[out.length - 1];
  if (tail[0] !== +last[0].toFixed(4) || tail[1] !== +last[1].toFixed(4)) out.push([+last[0].toFixed(4), +last[1].toFixed(4)]);
  return out;
}

function polygonRings(g: Node): Ring[][] {
  const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? (g.coordinates as unknown[]) : [];
  const out: Ring[][] = [];
  for (const p of Array.isArray(polys) ? polys : []) {
    if (!Array.isArray(p)) continue;
    const outer = thin(p[0], 80);
    if (outer && outer.length >= 4) out.push([outer]);
  }
  return out;
}

export function bbox(points: [number, number][]) {
  let minLon = 180, minLat = 90, maxLon = -180, maxLat = -90;
  for (const [x, y] of points) { minLon = Math.min(minLon, x); maxLon = Math.max(maxLon, x); minLat = Math.min(minLat, y); maxLat = Math.max(maxLat, y); }
  return { minLon, minLat, maxLon, maxLat };
}

function allPoints(g: Geometry | null): [number, number][] {
  if (!g) return [];
  if (g.type === "LineString") return g.coordinates as Ring;
  if (g.type === "Polygon") return (g.coordinates as Ring[]).flat();
  return (g.coordinates as Ring[][]).flat(2);
}

// ---------------------------------------------------------------- Toronto Police calls for service

const POLICE_SEVERE = /SHOOT|GUN|STAB|KNIFE|HOLD ?UP|ROBBERY|BOMB|EXPLOS|HOSTAGE|BARRICADE|HOMICIDE|SOUND OF SHOTS/;
const POLICE_HIGH = /ASSAULT|COLLISION|PERS.*INJ|IMPAIRED|FIRE|MISSING|SUSPICIOUS PACKAGE|PERSON IN CRISIS|BREAK & ENTER|ALARM.*HOLD|PURSUIT|THREAT/;

export function policeSeverity(callType: string): 2 | 3 | 4 {
  const t = callType.toUpperCase();
  return POLICE_SEVERE.test(t) ? 4 : POLICE_HIGH.test(t) ? 3 : 2;
}

export function parseTorontoPolice(body: Buffer): IncidentItem[] {
  const j = parseJson(body, "Toronto Police");
  if (j.error) throw new ProviderError("Toronto Police feed returned an error");
  const out: IncidentItem[] = [];
  for (const f of Array.isArray(j.features) ? (j.features as Node[]) : []) {
    const a = (f.attributes ?? {}) as Node;
    const g = (f.geometry ?? {}) as Node;
    const lat = typeof a.LATITUDE === "number" ? a.LATITUDE : g.y;
    const lon = typeof a.LONGITUDE === "number" ? a.LONGITUDE : g.x;
    const call = str(a.CALL_TYPE, 120);
    const when = date(a.OCCURRENCE_TIME);
    if (!okLat(lat) || !okLon(lon) || !call || !when) continue;
    // Calls have no stable public id beyond OBJECTID, which is reused, so the call itself identifies it.
    const code = str(a.CALL_TYPE_CODE, 20) ?? call;
    const streets = str(a.CROSS_STREETS, 200)?.replace(/\s+-\s*$/, "") ?? null;
    const division = str(a.DIVISION, 10);
    out.push({
      key: `tps:${when.getTime()}:${code}:${lat.toFixed(4)},${lon.toFixed(4)}`,
      kind: "POLICE", subtype: call, title: titleCase(call),
      description: [streets ? `Near ${titleCase(streets)}` : null, division ? `Division ${division.replace(/^D/, "")}` : null,
        "Initial call information, not confirmed by police."].filter(Boolean).join(" · "),
      severity: policeSeverity(call), lat, lon, geometry: null,
      area: streets ? titleCase(streets) : "Toronto", province: "ON", url: "https://www.tps.ca/data-maps/",
      startsAt: when, endsAt: null, updatedAt: when,
    });
  }
  return out;
}

// ---------------------------------------------------------------- Environment Canada weather alerts

export function weatherSeverity(type: string | null, colour: string | null): 1 | 2 | 3 | 4 {
  const c = (colour ?? "").toLowerCase();
  if (c === "red" || c === "orange") return 4;
  switch ((type ?? "").toLowerCase()) {
    case "warning": return 3;
    case "watch": return 2;
    case "advisory": return 2;
    default: return 1;
  }
}

export function parseWeatherAlerts(body: Buffer, now = Date.now()): IncidentItem[] {
  const j = parseJson(body, "weather alerts");
  const out: IncidentItem[] = [];
  for (const f of Array.isArray(j.features) ? (j.features as Node[]) : []) {
    const p = (f.properties ?? {}) as Node;
    if (String(p.status_en ?? "").toLowerCase() === "ended") continue;
    const expires = date(p.expiration_datetime);
    if (expires && expires.getTime() < now) continue;
    const rings = polygonRings((f.geometry ?? {}) as Node);
    if (!rings.length) continue;
    const geometry: Geometry = rings.length === 1 ? { type: "Polygon", coordinates: rings[0] } : { type: "MultiPolygon", coordinates: rings };
    const pts = allPoints(geometry);
    const b = bbox(pts);
    const name = str(p.alert_name_en, 120) ?? "weather alert";
    const area = str(p.feature_name_en, 200);
    const prov = str(p.province, 2);
    const colour = str(p.risk_colour_en, 20);
    const sev = weatherSeverity(str(p.alert_type, 20), colour);
    out.push({
      key: `eccc:${str(f.id, 200) ?? `${name}:${area}`}`,
      kind: "WEATHER", subtype: name, title: name.charAt(0).toUpperCase() + name.slice(1),
      description: str(p.alert_text_en, 1800),
      severity: sev, lat: (b.minLat + b.maxLat) / 2, lon: (b.minLon + b.maxLon) / 2, geometry,
      area, province: prov && /^[A-Z]{2}$/.test(prov) ? prov : null,
      url: prov ? `https://weather.gc.ca/warnings/index_e.html?prov=${prov.toLowerCase()}` : "https://weather.gc.ca/warnings/index_e.html",
      startsAt: date(p.publication_datetime), endsAt: date(p.event_end_datetime) ?? expires, updatedAt: date(p.publication_datetime),
    });
  }
  return out;
}

// ---------------------------------------------------------------- Open511 (DriveBC)

export function parseOpen511(body: Buffer, province: string): IncidentItem[] {
  const j = parseJson(body, "Open511");
  const out: IncidentItem[] = [];
  for (const e of Array.isArray(j.events) ? (j.events as Node[]) : []) {
    if (String(e.status ?? "ACTIVE") !== "ACTIVE") continue;
    const g = (e.geography ?? {}) as Node;
    let lat: number | null = null, lon: number | null = null, geometry: Geometry | null = null;
    if (g.type === "Point" && Array.isArray(g.coordinates)) {
      const [x, y] = g.coordinates as unknown[];
      if (okLon(x) && okLat(y)) { lon = x; lat = y; }
    } else if (g.type === "LineString") {
      const line = thin(g.coordinates, 60);
      if (line) { geometry = { type: "LineString", coordinates: line }; [lon, lat] = line[Math.floor(line.length / 2)]; }
    }
    if (lat == null || lon == null) continue;
    const type = String(e.event_type ?? "INCIDENT");
    const sev = String(e.severity ?? "UNKNOWN");
    const severity: IncidentItem["severity"] =
      type === "INCIDENT" ? (sev === "MAJOR" ? 3 : 2) : sev === "MAJOR" ? 2 : 1;
    const road = Array.isArray(e.roads) ? ((e.roads as Node[])[0] ?? {}) : {};
    const roadName = str(road.name, 120);
    const desc = str(e.description, 1800);
    const sub = Array.isArray(e.event_subtypes) ? str((e.event_subtypes as unknown[])[0], 60) : null;
    const label = titleCase((sub ?? type).replace(/_/g, " "));
    const id = str(e.id, 200);
    if (!id) continue;
    out.push({
      key: `open511:${id}`, kind: "ROAD", subtype: titleCase(type.replace(/_/g, " ")),
      title: roadName && roadName !== "Other Roads" ? `${label} on ${roadName}` : label,
      description: desc?.replace(/\s*Last update:.*$/i, "").trim() || desc,
      severity, lat, lon, geometry,
      area: Array.isArray(e.areas) ? str(((e.areas as Node[])[0] ?? {}).name, 200) : null,
      province, url: "https://www.drivebc.ca/",
      startsAt: date(e.created), endsAt: null, updatedAt: date(e.updated),
    });
  }
  return out;
}

// ---------------------------------------------------------------- City of Toronto road restrictions

export function parseTorontoRoads(body: Buffer, now = Date.now()): IncidentItem[] {
  const j = parseJson(body, "Toronto road restrictions");
  const out: IncidentItem[] = [];
  for (const c of Array.isArray(j.Closure) ? (j.Closure as Node[]) : []) {
    const type = String(c.type ?? "");
    const impact = String(c.maxImpact ?? "");
    // Most rows are low-impact utility work; keep closures, hazards and high-impact work only.
    if (type === "CONSTRUCTION" && impact !== "High") continue;
    if (Number(c.expired) === 1) continue;
    const start = date(c.startTime), end = date(c.endTime);
    if (start && start.getTime() > now + 6 * 3600_000) continue; // not started yet
    if (end && end.getTime() < now) continue;
    const lat = Number(c.latitude), lon = Number(c.longitude);
    const id = str(c.id, 60);
    if (!okLat(lat) || !okLon(lon) || !id) continue;
    const road = str(c.road, 120) ?? "road";
    const closed = type === "ROAD_CLOSED";
    const hazard = type === "HAZARD" || Number(c.planned) === 0;
    out.push({
      key: `torroad:${id}`, kind: "ROAD", subtype: closed ? "Road closed" : hazard ? "Hazard" : "Construction",
      title: closed ? `${road} closed` : hazard ? `Hazard on ${road}` : `Lane restrictions on ${road}`,
      description: [str(c.name, 300), str(c.description, 1200)].filter(Boolean).join(". ") || null,
      severity: hazard ? 3 : closed || impact === "High" ? 2 : 1, lat, lon, geometry: null,
      area: str(c.district, 60) ? titleCase(String(c.district)) : "Toronto", province: "ON",
      url: "https://www.toronto.ca/services-payments/streets-parking-transportation/road-restrictions-closures/",
      startsAt: start, endsAt: end, updatedAt: date(c.lastUpdated),
    });
  }
  return out;
}

// ---------------------------------------------------------------- fetch + store

export async function fetchIncidents(s: SourceRow): Promise<IncidentItem[]> {
  const r = await httpGet(s.feed_url, { headers: { Accept: "application/json" } });
  switch (s.source_type) {
    case "TPS_C4S": return parseTorontoPolice(r.body);
    case "ECCC_ALERTS": return parseWeatherAlerts(r.body);
    case "OPEN511": return parseOpen511(r.body, "BC");
    case "TORONTO_ROADS": return parseTorontoRoads(r.body);
    default: throw new ProviderError(`Unsupported incident source ${s.source_type}`);
  }
}

/** Upserts the snapshot and deactivates this source's incidents that are no longer listed. Returns the number of new incidents. */
export async function storeIncidents(db: Sql, source: SourceRow, items: IncidentItem[]): Promise<number> {
  const seen = new Set<string>();
  const rows = [];
  for (const i of items) {
    const key = truncate(i.key, 290);
    if (seen.has(key)) continue;
    seen.add(key);
    const b = i.geometry ? bbox(allPoints(i.geometry)) : null;
    rows.push({
      source_id: source.id, external_key: key, kind: i.kind, subtype: i.subtype ? truncate(i.subtype, 120) : null,
      title: truncate(i.title, 400), description: i.description ? truncate(i.description, 2000) : null, severity: i.severity,
      latitude: i.lat, longitude: i.lon, geometry: i.geometry ? JSON.stringify(i.geometry) : null,
      min_lat: b?.minLat ?? null, min_lon: b?.minLon ?? null, max_lat: b?.maxLat ?? null, max_lon: b?.maxLon ?? null,
      area: i.area ? truncate(i.area, 200) : null, province: i.province, url: safeHttpUrl(i.url), publisher: source.name,
      starts_at: i.startsAt, ends_at: i.endsAt, updated_at: i.updatedAt,
    });
  }
  let inserted = 0;
  for (let k = 0; k < rows.length; k += 200) {
    const chunk = rows.slice(k, k + 200);
    const res = await db<{ inserted: boolean }[]>`
      insert into incident ${db(chunk, "source_id", "external_key", "kind", "subtype", "title", "description", "severity",
        "latitude", "longitude", "geometry", "min_lat", "min_lon", "max_lat", "max_lon", "area", "province", "url", "publisher",
        "starts_at", "ends_at", "updated_at")}
      on conflict (external_key) do update set title = excluded.title, description = excluded.description,
        severity = excluded.severity, subtype = excluded.subtype, latitude = excluded.latitude, longitude = excluded.longitude,
        geometry = excluded.geometry, min_lat = excluded.min_lat, min_lon = excluded.min_lon, max_lat = excluded.max_lat,
        max_lon = excluded.max_lon, area = excluded.area, url = excluded.url, ends_at = excluded.ends_at,
        updated_at = excluded.updated_at, last_seen = now(), active = true
      returning (xmax = 0) as inserted`;
    inserted += res.filter((r) => r.inserted).length;
  }
  await db`
    update incident set active = false
    where source_id = ${source.id} and active and not (external_key = any(${[...seen]}::text[]))`;
  return inserted;
}
