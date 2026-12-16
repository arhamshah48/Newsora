import { BadRequest, dateParam, enumParam, handler, intParam, isoParam, json, slugParam } from "@/server/http";
import { search } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (req) => {
  const p = req.nextUrl.searchParams;
  const publisher = p.get("publisher") || null;
  if (publisher && publisher.length > 120) throw new BadRequest("Invalid publisher");
  return json(await search({
    q: (p.get("q") ?? "").slice(0, 200),
    category: slugParam(p.get("category"), "category"),
    country: isoParam(p.get("country")),
    publisher,
    from: dateParam(p.get("from"), false),
    to: dateParam(p.get("to"), true),
    sort: enumParam(p.get("sort"), ["relevance", "latest"] as const, "relevance"),
    page: intParam(p.get("page"), 0, 0, 100),
    size: intParam(p.get("size"), 20, 1, 50),
  }), { cache: "public" });
});
