import { z } from "zod";
import { config } from "./config";

/*
 * Driving routes from openrouteservice (free Standard key: about 2,000 directions a day, 40 a minute), served from
 * api.heigit.org since the old api.openrouteservice.org host was retired (it answers 410).
 * The key stays on the server (ORS_API_KEY). Answers are cached per instance by rounded coordinates, and a
 * per-instance minute budget keeps bursts under ORS's per-minute cap. Without a key the feature is off and the
 * map keeps showing straight-line distance.
 */

export interface DrivingRoute { meters: number; seconds: number; line: [number, number][] }
export type RouteResult = { available: true; route: DrivingRoute } | { available: false; reason: "off" | "busy" | "none" };

const MAX_KM = 300;
const cache = new Map<string, { at: number; result: RouteResult }>();
let minute = 0, used = 0;

const OrsResponse = z.object({
  features: z.array(z.object({
    geometry: z.object({ type: z.literal("LineString"), coordinates: z.array(z.array(z.number()).min(2)) }),
    properties: z.object({ summary: z.object({ distance: z.number().nonnegative().optional(), duration: z.number().nonnegative().optional() }) }),
  })).min(1),
});

export const routingEnabled = () => config.orsApiKey.trim().length >= 20;

const round = (n: number) => Math.round(n * 1e4) / 1e4; // about 10 m: nearby requests share a cache entry

function straightKm(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Keep at most ~300 points so the response stays small; the ends are always kept. */
function thin(coords: number[][]): [number, number][] {
  const step = Math.max(1, Math.ceil(coords.length / 300));
  const out: [number, number][] = [];
  coords.forEach((c, k) => { if (k % step === 0 || k === coords.length - 1) out.push([round(c[0]), round(c[1])]); });
  return out;
}

/** from/to are [lat, lon]. */
export async function drivingRoute(from: [number, number], to: [number, number]): Promise<RouteResult> {
  if (!routingEnabled()) return { available: false, reason: "off" };
  const a: [number, number] = [round(from[0]), round(from[1])], b: [number, number] = [round(to[0]), round(to[1])];
  if (straightKm(a, b) > MAX_KM) return { available: false, reason: "none" };
  const key = `${a}|${b}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.result;

  const m = Math.floor(Date.now() / 60_000);
  if (m !== minute) { minute = m; used = 0; }
  if (used >= config.orsPerMinute) return { available: false, reason: "busy" };
  used++;

  const res = await fetch(config.orsUrl, {
    method: "POST",
    headers: { Authorization: config.orsApiKey, "Content-Type": "application/json", Accept: "application/geo+json, application/json", "User-Agent": config.ingestion.userAgent },
    // Incidents and saved places can sit off the road network: let ORS snap each end to a road within 2 km.
    body: JSON.stringify({ coordinates: [[a[1], a[0]], [b[1], b[0]]], radiuses: [2000, 2000], instructions: false }),
    signal: AbortSignal.timeout(8000), cache: "no-store",
  });
  let result: RouteResult;
  if (res.status === 403 || res.status === 429) result = { available: false, reason: "busy" }; // daily or minute quota spent
  else if (res.status === 404 || res.status === 400) result = { available: false, reason: "none" }; // no road route
  else if (!res.ok) throw new Error(`Route lookup failed (${res.status})`);
  else {
    const f = OrsResponse.parse(await res.json()).features[0];
    const meters = f.properties.summary.distance ?? 0, seconds = f.properties.summary.duration ?? 0;
    result = { available: true, route: { meters: Math.round(meters), seconds: Math.round(seconds), line: thin(f.geometry.coordinates) } };
  }
  if (result.available || result.reason === "none") {
    if (cache.size > 2000) cache.clear();
    cache.set(key, { at: Date.now(), result });
  }
  return result;
}
