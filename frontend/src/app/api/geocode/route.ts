import { BadRequest, handler, json } from "@/server/http";
import { geocode } from "@/server/geocode";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (req) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 3 || q.length > 200) throw new BadRequest("Enter an address of 3 to 200 characters");
  return json({ results: await geocode(q) }, { cache: "none" });
});
