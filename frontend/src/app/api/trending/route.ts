import { countriesParam, handler, intParam, json } from "@/server/http";
import { trendingTopics } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (req) =>
  json(await trendingTopics(intParam(req.nextUrl.searchParams.get("limit"), 20, 1, 40),
    countriesParam(req.nextUrl.searchParams.get("countries"))), { cache: "public" }));
