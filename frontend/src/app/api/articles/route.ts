import { countriesParam, enumParam, handler, intParam, isoParam, json, slugParam } from "@/server/http";
import { feed } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (req) => {
  const p = req.nextUrl.searchParams;
  return json(await feed({
    sort: enumParam(p.get("sort"), ["latest", "important", "trending"] as const, "latest"),
    category: slugParam(p.get("category"), "category"),
    country: isoParam(p.get("country")),
    region: slugParam(p.get("region"), "region"),
    countries: countriesParam(p.get("countries")),
    page: intParam(p.get("page"), 0, 0, 200),
    size: intParam(p.get("size"), 20, 1, 50),
  }), { cache: "public" });
});
