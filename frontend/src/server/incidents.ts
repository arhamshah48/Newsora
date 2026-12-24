import type { Sql } from "./db";
import { httpGet, ProviderError, type SourceRow } from "./providers";
import { plainText, safeHttpUrl, truncate } from "./text";

/*
 * Located incidents from official open-data feeds. Every feed here publishes what is active right now,
 * with real coordinates, so each successful fetch replaces that source's active set.
 * Feed contents are untrusted: every string is reduced to plain text and every number is range-checked.
 */

export const INCIDENT_SOURCE_TYPES = new Set(["TPS_C4S", "ECCC_ALERTS", "OPEN511", "TORONTO_ROADS", "ARCGIS_ROADS", "HQ_OUTAGES", "BCWS_FIRES", "CWFIS_FIRES"]);

export type IncidentKind = "POLICE" | "WEATHER" | "ROAD" | "POWER" | "FIRE";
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

// ---------------------------------------------------------------- Municipal open-data closures (ArcGIS)
// Region of Waterloo, City of Cambridge and City of Brampton publish their closure lists as open ArcGIS layers.
// Each feed URL asks only for the fields below; contact names, phone numbers and e-mails are never requested.

type Path = [number, number][];
function arcLine(g: unknown): Path | null {
  const paths = (g as Node | null)?.paths;
  if (!Array.isArray(paths)) return null;
  const all = (paths as unknown[]).flatMap((p) => (Array.isArray(p) ? p : []));
  return thin(all, 60);
}
const up = (v: unknown, max = 120) => (str(v, max) ?? "").trim();
const road = (v: unknown) => titleCase(up(v)).replace(/\b(St|Rd|Dr|Ave|Blvd|Cres|Hwy)\b\.?/g, "$1").replace(/\b([NSEW])\b/g, (m) => m.toUpperCase()).replace(/ (And|At|Of) /g, (m) => m.toLowerCase());
const between = (a: unknown, b: unknown) => {
  const from = road(a), to = road(b);
  return from && to ? ` between ${from} and ${to}` : from ? ` at ${from}` : "";
};

export function parseArcgisClosures(body: Buffer, publisher: string, now = Date.now()): IncidentItem[] {
  const j = parseJson(body, publisher);
  if (j.error) throw new ProviderError(`${publisher} returned an error`);
  const out: IncidentItem[] = [];
  for (const f of Array.isArray(j.features) ? (j.features as Node[]) : []) {
    const a = (f.attributes ?? {}) as Node;
    const line = arcLine(f.geometry);
    if (!line) continue;
    const [lon, lat] = line[Math.floor(line.length / 2)];
    if (lat < 41.5 || lat > 57 || lon < -95.5 || lon > -74) continue; // Ontario only
    let id: string | null, title: string, severity: IncidentItem["severity"], subtype: string, area: string | null;
    let description: string | null, start: Date | null, end: Date | null, updated: Date | null, url: string;
    if ("CLOSURE_TYPE" in a || "MUNICIPALITY" in a) {
      // Region of Waterloo: Closed | Partially Closed | Lane Reduced | No Closure
      const st = up(a.STATUS, 40);
      if (!st || /no closure/i.test(st)) continue;
      const closed = /^closed$/i.test(st);
      id = str(a.CLOSURE_ID, 40);
      const street = road(a.STREET_NAME);
      title = closed ? `${street} closed` : /partial/i.test(st) ? `${street} partially closed` : `Lane reductions on ${street}`;
      title += between(a.STREET_FROM, a.STREET_TO);
      severity = closed ? 3 : 2; subtype = closed ? "Road closed" : "Lane restriction";
      area = str(a.MUNICIPALITY, 60);
      description = [str(a.REASON, 120), str(a.DETAILS, 600), str(a.DETOUR, 300) ? `Detour: ${str(a.DETOUR, 300)}` : null].filter(Boolean).join(". ") || null;
      start = date(a.DATE_FROM); end = date(a.DATE_TO); updated = date(a.Edit_Date);
      url = "https://www.regionofwaterloo.ca/en/living-here/road-closures.aspx";
    } else if ("LISTINGSTARTDATETIME" in a || "PROJECTLOCATION" in a) {
      // City of Brampton (long-term closures and construction)
      id = str(a.LIST_ID, 40);
      const street = road(a.STREET);
      const kind = up(a.DESCRIPTION, 60) || "Closure";
      title = `${titleCase(kind)} on ${street}${str(a.PROJECTLOCATION, 160) ? ` (${str(a.PROJECTLOCATION, 160)})` : ""}`;
      severity = 2; subtype = titleCase(kind); area = "Brampton";
      description = str(a.BODY, 900);
      start = date(a.LISTINGSTARTDATETIME); end = date(a.LISTINGENDDATETIME); updated = date(a.LAST_EDITED_DATE);
      url = "https://www.brampton.ca/EN/residents/Roads/Pages/Road-Closures.aspx";
    } else {
      // City of Cambridge: HIGH | MODERATE | LOW | FULL CLOSURE ... | LANE CLOSURE ONLY
      const st = up(a.STATUS, 60).toUpperCase();
      if (!st || st === "LOW") continue;
      const full = st.startsWith("FULL") || (st === "HIGH" && /all lanes/i.test(up(a.DETAILS, 200)));
      id = str(a.CLOSURE_ID, 40);
      const street = road(a.STREET_NAME);
      title = (full ? `${street} closed` : `Lane closure on ${street}`) + between(a.STREET_FROM, a.STREET_TO);
      severity = full ? 3 : 2; subtype = full ? "Road closed" : "Lane restriction"; area = "Cambridge";
      description = [str(a.REASON, 120), str(a.DETAILS, 300)].filter(Boolean).join(". ") || null;
      start = date(a.DATE_FROM); end = date(a.DATE_TO); updated = date(a.LAST_UPDATED);
      url = "https://www.cambridge.ca/en/parks-recreation-culture/road-closures.aspx";
    }
    if (!id) continue;
    if (start && start.getTime() > now + 12 * 3600_000) continue; // not started yet
    if (end && end.getTime() < now) continue;
    out.push({
      key: `arcroad:${publisher.toLowerCase().replace(/[^a-z]+/g, "-")}:${id}`, kind: "ROAD", subtype, title: truncate(title, 300),
      description, severity, lat, lon, geometry: { type: "LineString", coordinates: line },
      area, province: "ON", url, startsAt: start, endsAt: end, updatedAt: updated,
    });
  }
  return out;
}

// ---------------------------------------------------------------- Hydro-Québec power outages
// Open data (donnees.hydroquebec.com, "pannes-interruptions", CC BY-NC 4.0). Two documented requests:
// bisversion.json gives the current file number, then bismarkers{number}.json lists the outages as arrays:
// [customers, start, estimated restoration, "P", "[lon, lat]", crew status, unused, cause code, municipality id, message id]

const HQ_STATUS: Record<string, string> = { A: "Crew assigned", L: "Crew on site", R: "Crew on the way" };
function hqCause(code: number): string | null {
  if ([11, 12, 13, 14, 15, 58, 70, 72, 73, 74, 79].includes(code)) return "Equipment failure";
  if ([21, 22, 24, 25, 26].includes(code)) return "Weather";
  if ([31, 32, 33, 34, 41, 42, 43, 44, 54, 55, 56, 57].includes(code)) return "Accident or incident";
  if (code === 51) return "Vegetation";
  if (code === 52 || code === 53) return "Animal";
  return null;
}
const hqDate = (v: unknown): Date | null => {
  const m = typeof v === "string" && /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(v.trim());
  if (!m) return null;
  // Hydro-Québec times are Eastern local time; resolve the offset for that date.
  const guess = new Date(`${m[1]}T${m[2]}Z`);
  const tz = new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", timeZoneName: "shortOffset" })
    .formatToParts(guess).find((p) => p.type === "timeZoneName")?.value ?? "GMT-5";
  const off = /GMT([+-]\d+)/.exec(tz)?.[1] ?? "-5";
  const d = new Date(guess.getTime() - Number(off) * 3600_000);
  return Number.isNaN(d.getTime()) ? null : d;
};

export function parseHydroQuebec(body: Buffer): IncidentItem[] {
  const j = parseJson(body, "Hydro-Québec outages");
  const rows = Array.isArray(j.pannes) ? (j.pannes as unknown[]) : null;
  if (!rows) throw new ProviderError("Unexpected Hydro-Québec response");
  const out: IncidentItem[] = [];
  for (const r of rows) {
    if (!Array.isArray(r)) continue;
    const customers = Number(r[0]);
    if (!Number.isFinite(customers) || customers < 1) continue;
    let lon: unknown, lat: unknown;
    try { [lon, lat] = JSON.parse(String(r[4])) as unknown[]; } catch { continue; }
    if (!okLat(lat) || !okLon(lon) || lat < 44.9 || lat > 63 || lon < -80 || lon > -57) continue; // Québec only
    const start = hqDate(r[1]), etr = hqDate(r[2]);
    const status = HQ_STATUS[String(r[5] ?? "").trim()] ?? null;
    const cause = hqCause(Number(r[7]));
    const n = customers.toLocaleString("en-CA");
    out.push({
      // The feed has no outage id; location + start time identify an outage across refreshes.
      key: `hq:${(lat as number).toFixed(4)},${(lon as number).toFixed(4)}:${str(r[1], 20) ?? ""}`,
      kind: "POWER", subtype: "Power outage",
      title: `Power outage: ${n} customer${customers === 1 ? "" : "s"}`,
      description: [cause ? `Cause: ${cause}.` : null, status ? `${status}.` : null,
        etr && etr.getTime() > Date.now() ? `Estimated restoration ${etr.toLocaleString("en-CA", { timeZone: "America/Toronto", dateStyle: "medium", timeStyle: "short" }).replace(/\.$/, "")}.` : null]
        .filter(Boolean).join(" ") || null,
      severity: customers >= 5000 ? 4 : customers >= 500 ? 3 : customers >= 50 ? 2 : 1,
      lat: lat as number, lon: lon as number, geometry: null,
      area: null, province: "QC", url: "https://poweroutages.hydroquebec.com/poweroutages/service-interruption-report/",
      startsAt: start, endsAt: etr, updatedAt: null,
    });
  }
  return out;
}

async function fetchHydroQuebec(versionUrl: string): Promise<IncidentItem[]> {
  const v = (await httpGet(versionUrl, { headers: { Accept: "application/json" } })).body.toString("utf8").trim().replace(/^"|"$/g, "");
  if (!/^\d{14}$/.test(v)) throw new ProviderError("Unexpected Hydro-Québec version number");
  const r = await httpGet(new URL(`bismarkers${v}.json`, versionUrl).toString(), { headers: { Accept: "application/json" } });
  return parseHydroQuebec(r.body);
}

// ---------------------------------------------------------------- wildfires
// Stage of control, as wildfire agencies report it. Severity rises with how uncontrolled and how large a fire is.
const FIRE_STAGE: Record<string, { label: string; sev: 1 | 2 | 3 }> = {
  OC: { label: "Out of control", sev: 3 }, BH: { label: "Being held", sev: 2 }, UC: { label: "Under control", sev: 1 },
  MOD: { label: "Modified response", sev: 1 }, PRE: { label: "Prescribed burn", sev: 1 },
};
const STAGE_BY_NAME: Record<string, string> = { "out of control": "OC", "being held": "BH", "under control": "UC" };
const AGENCY: Record<string, string> = {
  ab: "Alberta", sk: "Saskatchewan", mb: "Manitoba", on: "Ontario", qc: "Quebec", nb: "New Brunswick", ns: "Nova Scotia",
  pe: "Prince Edward Island", nl: "Newfoundland and Labrador", yt: "Yukon", nt: "Northwest Territories", nu: "Nunavut",
  pc: "Parks Canada", bc: "British Columbia",
};
const PROV_OF_AGENCY: Record<string, string> = { ab: "AB", sk: "SK", mb: "MB", on: "ON", qc: "QC", nb: "NB", ns: "NS", pe: "PE", nl: "NL", yt: "YT", nt: "NT", nu: "NU", bc: "BC" };
function fireSeverity(stage: string, hectares: number | null, ofNote = false): 1 | 2 | 3 | 4 {
  const base = FIRE_STAGE[stage]?.sev ?? 2;
  if (ofNote || (stage === "OC" && (hectares ?? 0) >= 1000)) return 4;
  return base;
}
const fmtHa = (ha: number | null) => (ha == null ? null : ha < 10 ? `${ha.toFixed(1)} ha` : `${Math.round(ha).toLocaleString("en-CA")} ha`);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : typeof v === "string" && /^\d+(\.\d+)?$/.test(v) ? Number(v) : null);

/**
 * BC Wildfire Service active fires (ArcGIS, GeoJSON, Open Government Licence – British Columbia).
 * Fires reported as "Out" are skipped; each fire links to its official BC Wildfire Service page.
 */
export function parseBcWildfires(body: Buffer): IncidentItem[] {
  const j = parseJson(body, "BC Wildfire Service");
  if (j.error) throw new ProviderError("BC Wildfire Service returned an error");
  const out: IncidentItem[] = [];
  for (const f of Array.isArray(j.features) ? (j.features as Node[]) : []) {
    const p = (f.properties ?? {}) as Node;
    const status = up(p.FIRE_STATUS, 40);
    if (!status || /^out$/i.test(status)) continue;
    const c = ((f.geometry ?? {}) as Node).coordinates as unknown;
    const lon = Array.isArray(c) ? c[0] : p.LONGITUDE, lat = Array.isArray(c) ? c[1] : p.LATITUDE;
    if (!okLat(lat) || !okLon(lon) || lat < 48 || lat > 60.5 || lon < -140 || lon > -113) continue;
    const id = str(p.FIRE_NUMBER, 20);
    if (!id) continue;
    const stage = STAGE_BY_NAME[status.toLowerCase()] ?? "OC";
    const ha = num(p.CURRENT_SIZE);
    const ofNote = String(p.FIRE_OF_NOTE_IND ?? "").toUpperCase() === "Y";
    const place = str(p.GEOGRAPHIC_DESCRIPTION, 120);
    const name = str(p.INCIDENT_NAME, 120);
    const label = name && name !== id ? name : place ? `${place} wildfire` : `Wildfire ${id}`;
    const cause = str(p.FIRE_CAUSE, 40);
    out.push({
      key: `bcws:${id}:${str(p.FIRE_YEAR, 4) ?? ""}`, kind: "FIRE", subtype: FIRE_STAGE[stage].label,
      title: truncate(`${label}${ofNote ? " (wildfire of note)" : ""}`, 300),
      description: [`${FIRE_STAGE[stage].label}`, fmtHa(ha), cause ? `Cause: ${cause.toLowerCase()}` : null, `Fire number ${id}`].filter(Boolean).join(". ") + ".",
      severity: fireSeverity(stage, ha, ofNote), lat, lon, geometry: null,
      area: place, province: "BC",
      url: safeHttpUrl(str(p.FIRE_URL, 300)) ?? "https://wildfiresituation.nrs.gov.bc.ca/map",
      startsAt: date(p.IGNITION_DATE), endsAt: null, updatedAt: null,
    });
  }
  return out;
}

/**
 * Canadian Wildland Fire Information System, agency-reported active fires (Natural Resources Canada, WFS GeoJSON,
 * Open Government Licence – Canada). Only the latest situation report is used, BC fires are skipped (the BC Wildfire
 * Service feed has more detail), and fires reported as out are dropped.
 */
export function parseCwfisFires(body: Buffer): IncidentItem[] {
  const j = parseJson(body, "CWFIS active fires");
  const feats = Array.isArray(j.features) ? (j.features as Node[]) : [];
  const props = feats.map((f) => (f.properties ?? {}) as Node);
  const latest = props.reduce((m, p) => Math.max(m, date(p.situation_report_date)?.getTime() ?? 0), 0);
  const out: IncidentItem[] = [];
  feats.forEach((f, k) => {
    const p = props[k];
    const reported = date(p.situation_report_date)?.getTime() ?? 0;
    if (latest && reported < latest - 36 * 3600_000) return; // older reports
    const agency = up(p.agency_code, 4).toLowerCase();
    if (agency === "bc") return;
    const stage = up(p.stage_of_control_status, 8).toUpperCase();
    if (!stage || stage === "OUT" || stage === "EX") return;
    const c = ((f.geometry ?? {}) as Node).coordinates as unknown;
    const lon = Array.isArray(c) ? c[0] : p.longitude, lat = Array.isArray(c) ? c[1] : p.latitude;
    if (!okLat(lat) || !okLon(lon) || lat < 41 || lat > 84 || lon < -142 || lon > -52) return;
    const id = str(p.agency_fire_id, 40);
    if (!id) return;
    const ha = num(p.fire_size);
    const where = AGENCY[agency] ?? agency.toUpperCase();
    const stageLabel = FIRE_STAGE[stage]?.label ?? "Active";
    const prescribed = Number(p.fire_was_prescribed) === 1;
    out.push({
      key: `cwfis:${agency}:${id}`, kind: "FIRE", subtype: prescribed ? "Prescribed burn" : stageLabel,
      title: truncate(`${prescribed ? "Prescribed burn" : "Wildfire"} ${id} (${where})`, 300),
      description: [stageLabel, fmtHa(ha), str(p.national_fire_cause, 40) ? `Cause: ${str(p.national_fire_cause, 40)!.toLowerCase()}` : null,
        `Reported by ${where}`].filter(Boolean).join(". ") + ".",
      severity: prescribed ? 1 : fireSeverity(stage, ha), lat, lon, geometry: null,
      area: where, province: PROV_OF_AGENCY[agency] ?? null,
      url: "https://cwfis.cfs.nrcan.gc.ca/interactive-map",
      startsAt: null, endsAt: null, updatedAt: date(p.status_date) ?? (reported ? new Date(reported) : null),
    });
  });
  return out;
}

// ---------------------------------------------------------------- fetch + store

export async function fetchIncidents(s: SourceRow): Promise<IncidentItem[]> {
  if (s.source_type === "HQ_OUTAGES") return fetchHydroQuebec(s.feed_url);
  const r = await httpGet(s.feed_url, { headers: { Accept: "application/json" } });
  switch (s.source_type) {
    case "TPS_C4S": return parseTorontoPolice(r.body);
    case "ECCC_ALERTS": return parseWeatherAlerts(r.body);
    case "OPEN511": return parseOpen511(r.body, "BC");
    case "TORONTO_ROADS": return parseTorontoRoads(r.body);
    case "ARCGIS_ROADS": return parseArcgisClosures(r.body, s.name);
    case "BCWS_FIRES": return parseBcWildfires(r.body);
    case "CWFIS_FIRES": return parseCwfisFires(r.body);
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
      -- Feeds list the same incidents on every poll. Rewrite a row only when it changed, came back, or hasn't been
      -- confirmed for 30 minutes: rewriting every row each poll was a large share of the database's disk writes.
      where not incident.active or incident.last_seen < now() - interval '30 minutes'
        or (incident.title, incident.description, incident.severity, incident.subtype, incident.latitude, incident.longitude,
            incident.geometry, incident.area, incident.url, incident.ends_at, incident.updated_at)
          is distinct from (excluded.title, excluded.description, excluded.severity, excluded.subtype, excluded.latitude,
            excluded.longitude, excluded.geometry, excluded.area, excluded.url, excluded.ends_at, excluded.updated_at)
      returning (xmax = 0) as inserted`;
    inserted += res.filter((r) => r.inserted).length;
  }
  await db`
    update incident set active = false, last_seen = now()
    where source_id = ${source.id} and active and not (external_key = any(${[...seen]}::text[]))`;
  return inserted;
}
