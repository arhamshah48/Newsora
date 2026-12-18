import { countriesParam, handler, json } from "@/server/http";
import { home } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (req) =>
  json(await home(countriesParam(req.nextUrl.searchParams.get("countries"))), { cache: "public" }));
