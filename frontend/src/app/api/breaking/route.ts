import { handler, json } from "@/server/http";
import { breakingTicker } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async () => json(await breakingTicker(), { cache: "public" }));
