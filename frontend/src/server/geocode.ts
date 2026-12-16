import { config } from "./config";
import { plainText } from "./text";
import type { GeocodeResult } from "@/lib/types";

/*
 * Address lookup through OpenStreetMap's Nominatim, used only when someone types an office address.
 * Its usage policy allows light use like this: at most one request per second, an identifying
 * User-Agent, and cached results. Calls are serialised per server instance to honour the limit.
 */
const cache = new Map<string, { at: number; results: GeocodeResult[] }>();
let chain: Promise<unknown> = Promise.resolve();
let lastCall = 0;

export async function geocode(query: string): Promise<GeocodeResult[]> {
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
