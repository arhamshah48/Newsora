import { countriesParam, handler, intParam, json } from "@/server/http";
import { topStories } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (req) => {
  const p = req.nextUrl.searchParams;
  return json(await topStories(intParam(p.get("page"), 0, 0, 100), intParam(p.get("size"), 20, 1, 50), countriesParam(p.get("countries"))), { cache: "public" });
});
