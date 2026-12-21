import { BadRequest, handler, json } from "@/server/http";
import { suggest } from "@/server/geocode";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Address suggestions while someone types in the map search (Canada and the US). */
export const GET = handler(async (req) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 3 || q.length > 200) throw new BadRequest("Enter 3 to 200 characters");
  return json({ results: await suggest(q) }, { cache: "none" });
});
