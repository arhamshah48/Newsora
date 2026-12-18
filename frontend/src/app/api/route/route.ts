import type { NextRequest } from "next/server";
import { BadRequest, handler, json } from "@/server/http";
import { drivingRoute } from "@/server/routing";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function point(v: string | null, name: string): [number, number] {
  const m = /^(-?\d{1,2}(?:\.\d{1,7})?),(-?\d{1,3}(?:\.\d{1,7})?)$/.exec(v ?? "");
  const lat = Number(m?.[1]), lon = Number(m?.[2]);
  if (!m || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new BadRequest(`Invalid ${name}`);
  return [lat, lon];
}

// Route lookups use a shared daily quota, so each visitor gets a smaller allowance than other endpoints.
const windows = new Map<string, { minute: number; count: number }>();
function tooMany(req: NextRequest) {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const minute = Math.floor(Date.now() / 60_000);
  const w = windows.get(ip);
  const next = !w || w.minute !== minute ? { minute, count: 1 } : { minute, count: w.count + 1 };
  windows.set(ip, next);
  if (windows.size > 20_000) for (const [k, v] of windows) if (v.minute !== minute) windows.delete(k);
  return next.count > 12;
}

/** GET /api/route?from=lat,lon&to=lat,lon → driving distance and time, or why there is none. */
export const GET = handler(async (req) => {
  const from = point(req.nextUrl.searchParams.get("from"), "start"), to = point(req.nextUrl.searchParams.get("to"), "destination");
  if (tooMany(req)) return json({ available: false, reason: "busy" }, { cache: "none" });
  return json(await drivingRoute(from, to), { cache: "none" });
});
