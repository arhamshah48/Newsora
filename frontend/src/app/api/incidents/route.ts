import { handler, intParam, json } from "@/server/http";
import { incidents } from "@/server/incidentQueries";
import { LAYERS } from "@/lib/features";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const KINDS = new Set(LAYERS.map(([k]) => k));

/**
 * Incidents for the live map. ?off= lists the map layers switched off for this reader: the middleware sets it
 * (replacing anything the browser sent), so each combination is cached on its own and hidden layers never leave.
 */
export const GET = handler(async (req) => {
  const hours = intParam(req.nextUrl.searchParams.get("hours"), 0, 0, 48);
  const off = new Set((req.nextUrl.searchParams.get("off") ?? "").split(",").filter((k) => KINDS.has(k)));
  const feed = await incidents(hours);
  if (off.size) feed.incidents = feed.incidents.filter((i) => !off.has(i.kind));
  return json(feed, { cache: "collected" });
});
