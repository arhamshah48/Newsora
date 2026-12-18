import type { Incident } from "./types";

/** An office the user watches. Stored only in this browser. */
export interface Office { id: string; name: string; address: string | null; city?: string | null; lat: number; lon: number; radiusKm: number }

export interface Alert {
  key: string;            // stable per incident + office, used to avoid repeat notifications
  incident: Incident;
  office: Office;
  distanceKm: number;     // 0 when the office is inside the incident's area
  inside: boolean;
}

const R = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

type Pt = [number, number]; // [lon, lat]

/** Ray casting on lon/lat; fine for the regional polygons used by weather alerts. */
export function pointInRing(lon: number, lat: number, ring: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function polygons(g: Incident["geometry"]): Pt[][][] {
  if (!g) return [];
  if (g.type === "Polygon") return [g.coordinates as Pt[][]];
  if (g.type === "MultiPolygon") return g.coordinates as Pt[][][];
  return [];
}

export function insideArea(lat: number, lon: number, i: Incident): boolean {
  if (i.bbox) {
    const [minLon, minLat, maxLon, maxLat] = i.bbox;
    if (lon < minLon || lon > maxLon || lat < minLat || lat > maxLat) return false;
  }
  return polygons(i.geometry).some((p) => p.length > 0 && pointInRing(lon, lat, p[0]) && !p.slice(1).some((hole) => pointInRing(lon, lat, hole)));
}

/** Distance from a point to a polyline, using a local flat projection (accurate to a few metres at city scale). */
export function distanceToLineKm(lat: number, lon: number, line: Pt[]): number {
  if (line.length === 0) return Infinity;
  const kx = 111.32 * Math.cos(rad(lat)), ky = 110.57;
  let best = Infinity;
  for (let i = 0; i < line.length; i++) {
    const ax = (line[i][0] - lon) * kx, ay = (line[i][1] - lat) * ky;
    if (i === line.length - 1) { best = Math.min(best, Math.hypot(ax, ay)); break; }
    const bx = (line[i + 1][0] - lon) * kx, by = (line[i + 1][1] - lat) * ky;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/** Large events reach further than a city radius: an M6 earthquake matters well beyond 5 km. */
export function reachKm(i: Incident, radiusKm: number): number {
  if (i.kind === "DISASTER") return Math.max(radiusKm, [0, 25, 50, 150, 300][i.severity]);
  // Wildfires: smoke, evacuation alerts and highway closures reach well past the fire itself.
  if (i.kind === "FIRE") return Math.max(radiusKm, [0, 10, 25, 50, 100][i.severity]);
  return radiusKm;
}

export function distanceKm(o: { lat: number; lon: number }, i: Incident): { km: number; inside: boolean } {
  if (i.geometry && (i.geometry.type === "Polygon" || i.geometry.type === "MultiPolygon")) {
    const inside = insideArea(o.lat, o.lon, i);
    return { km: inside ? 0 : haversineKm(o.lat, o.lon, i.lat, i.lon), inside };
  }
  if (i.geometry?.type === "LineString") return { km: distanceToLineKm(o.lat, o.lon, i.geometry.coordinates as Pt[]), inside: false };
  return { km: haversineKm(o.lat, o.lon, i.lat, i.lon), inside: false };
}

/**
 * Every incident that affects an office: inside an alert area (weather) or within the office's radius
 * (point and line incidents). Sorted by severity, then distance.
 */
export function matchAlerts(offices: Office[], incidents: Incident[], minSeverity = 1): Alert[] {
  const out: Alert[] = [];
  for (const i of incidents) {
    if (i.severity < minSeverity) continue;
    const area = i.geometry?.type === "Polygon" || i.geometry?.type === "MultiPolygon";
    for (const o of offices) {
      const { km, inside } = distanceKm(o, i);
      if (area ? inside : km <= reachKm(i, o.radiusKm)) {
        out.push({ key: `${i.id}|${o.id}`, incident: i, office: o, distanceKm: km, inside });
      }
    }
  }
  return out.sort((a, b) => b.incident.severity - a.incident.severity || a.distanceKm - b.distanceKm);
}

export interface OfficeItem { incident: Incident; km: number; inside: boolean; alert: boolean }

/**
 * Every active incident around an office, nearest first. Weather alerts count only when the office is inside
 * the warned area (their centre point says nothing about how far the hazard is); large disasters count out to
 * their reach. "alert" marks what is within the office's own alert radius, i.e. what the Alerts tab shows.
 */
export function officeItems(office: { lat: number; lon: number; radiusKm: number }, incidents: Incident[], rangeKm: number): OfficeItem[] {
  const out: OfficeItem[] = [];
  for (const i of incidents) {
    if (!i.active) continue;
    const { km, inside } = distanceKm(office, i);
    const area = i.geometry?.type === "Polygon" || i.geometry?.type === "MultiPolygon";
    if (area ? !inside : km > Math.max(rangeKm, reachKm(i, office.radiusKm))) continue;
    out.push({ incident: i, km, inside, alert: area ? inside : km <= reachKm(i, office.radiusKm) });
  }
  return out;
}

/** A circle as a GeoJSON ring, for drawing an office's watch radius. */
export function circleRing(lat: number, lon: number, km: number, steps = 64): Pt[] {
  const ring: Pt[] = [];
  for (let s = 0; s <= steps; s++) {
    const a = (s / steps) * 2 * Math.PI;
    ring.push([lon + (km / (111.32 * Math.cos(rad(lat)))) * Math.cos(a), lat + (km / 110.57) * Math.sin(a)]);
  }
  return ring;
}

export const SEVERITY_LABEL = ["", "Info", "Minor", "Moderate", "Severe"] as const;
