import { sql, type Sql } from "./db";
import type { Incident, IncidentFeed } from "@/lib/types";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** Shapes were stored as JSON text inside the jsonb column, so they come back as strings: turn them back into objects. */
function shape(g: unknown): Incident["geometry"] {
  let v = g;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { return null; } }
  const t = (v as { type?: unknown } | null)?.type;
  return t === "Polygon" || t === "MultiPolygon" || t === "LineString" ? (v as Incident["geometry"]) : null;
}
const HAZARD_SEVERITY: Record<string, Incident["severity"]> = { red: 4, orange: 3, yellow: 2, green: 1 };

interface IncidentRow {
  id: number; kind: Incident["kind"]; subtype: string | null; title: string; description: string | null; severity: number;
  latitude: number; longitude: number; geometry: unknown; min_lat: number | null; min_lon: number | null;
  max_lat: number | null; max_lon: number | null; area: string | null; province: string | null; url: string | null;
  publisher: string; starts_at: Date | null; ends_at: Date | null; updated_at: Date | null; first_seen: Date; active: boolean;
}
const ROW_COLS = "id, kind, subtype, title, description, severity, latitude, longitude, geometry, min_lat, min_lon, max_lat, max_lon, area, province, url, publisher, starts_at, ends_at, updated_at, first_seen, active";

/** Incidents this instance has already downloaded, with the version (a hash of the row) each one had. */
const known = new Map<number, { v: string; row: IncidentRow }>();

/**
 * Incident rows, downloading only the ones this instance does not have yet or that changed. Map shapes make a
 * full read about 2 MB while little changes between reads, so ids and versions are read first.
 */
async function incidentRows(db: Sql, hours: number, since: Date): Promise<IncidentRow[]> {
  const wanted = await db<{ id: number; v: string }[]>`
    select id, left(md5(row(${db.unsafe(ROW_COLS)})::text), 16) as v
    from incident
    where active or (${hours > 0} and last_seen > ${since})
    order by severity desc, coalesce(updated_at, first_seen) desc
    limit 3000`;
  const local = new Map<number, IncidentRow>();
  const missing: number[] = [];
  for (const w of wanted) {
    const k = known.get(w.id);
    if (k?.v === w.v) local.set(w.id, k.row); else missing.push(w.id);
  }
  if (missing.length) {
    const rows = await db<(IncidentRow & { v: string })[]>`
      select ${db.unsafe(ROW_COLS)}, left(md5(row(${db.unsafe(ROW_COLS)})::text), 16) as v
      from incident where id = any(${missing}::bigint[])`;
    for (const { v, ...row } of rows) { known.set(row.id, { v, row }); local.set(row.id, row); }
  }
  if (known.size > 6000) for (const id of known.keys()) if (!local.has(id)) known.delete(id);
  return wanted.map((w) => local.get(w.id)).filter((r): r is IncidentRow => r != null);
}

/** Active incidents (plus, with `hours` > 0, ones that ended within that window) and recent verified hazards. */
export async function incidents(hours: number): Promise<IncidentFeed> {
  const db = sql();
  const since = new Date(Date.now() - hours * 3600_000);
  const [rows, hazards, sources] = await Promise.all([
    incidentRows(db, hours, since),
    db<{ id: number; title: string; latitude: number; longitude: number; severity: string | null; event_time: Date | null;
      source_url: string | null; created_at: Date; external_key: string; country: string | null }[]>`
      select id, title, latitude, longitude, severity, event_time, source_url, created_at, external_key, country
      from map_event
      where location_precision = 'EXACT' and verified and coalesce(event_time, created_at) > now() - interval '72 hours'
      order by event_time desc nulls last limit 300`,
    db<{ name: string; last_success_at: Date | null; consecutive_failures: number }[]>`
      select name, max(last_success_at) as last_success_at, min(consecutive_failures) as consecutive_failures
      from news_source
      where active and source_type in ('TPS_C4S', 'ECCC_ALERTS', 'OPEN511', 'TORONTO_ROADS', 'ARCGIS_ROADS', 'HQ_OUTAGES', 'BCWS_FIRES', 'CWFIS_FIRES', 'USGS', 'GDACS')
      group by name order by name`,
  ]);
  const list: Incident[] = rows.map((r) => ({
    id: `i${r.id}`, kind: r.kind, subtype: r.subtype, title: r.title, description: r.description,
    severity: Math.min(4, Math.max(1, r.severity)) as Incident["severity"], lat: r.latitude, lon: r.longitude,
    geometry: shape(r.geometry), bbox: r.min_lat != null && r.min_lon != null && r.max_lat != null && r.max_lon != null
      ? [r.min_lon, r.min_lat, r.max_lon, r.max_lat] : null,
    area: r.area, province: r.province, url: r.url, publisher: r.publisher, startsAt: iso(r.starts_at), endsAt: iso(r.ends_at),
    updatedAt: iso(r.updated_at), firstSeen: r.first_seen.toISOString(), active: r.active,
    country: "CA", // every road, police, weather, outage and fire feed collected today is Canadian
  }));
  for (const h of hazards) {
    const quake = h.external_key.startsWith("usgs");
    const severity = HAZARD_SEVERITY[(h.severity ?? "").toLowerCase()] ?? 2;
    list.push({
      id: `h${h.id}`, kind: "DISASTER", subtype: quake ? "Earthquake" : "Disaster alert", title: h.title, description: null,
      severity, lat: h.latitude, lon: h.longitude, geometry: null, bbox: null, area: null, province: null, url: h.source_url,
      publisher: quake ? "USGS" : "GDACS", startsAt: iso(h.event_time), endsAt: null, updatedAt: iso(h.event_time),
      firstSeen: h.created_at.toISOString(), active: true, country: h.country,
    });
  }
  return {
    incidents: list,
    generatedAt: new Date().toISOString(),
    sources: sources.map((s) => ({ name: s.name, healthy: s.consecutive_failures === 0 && s.last_success_at != null, lastSuccessAt: iso(s.last_success_at) })),
  };
}
