import { handler, intParam, json } from "@/server/http";
import { incidents } from "@/server/incidentQueries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (req) => {
  const hours = intParam(req.nextUrl.searchParams.get("hours"), 0, 0, 48);
  return json(await incidents(hours), { cache: "public" });
});
