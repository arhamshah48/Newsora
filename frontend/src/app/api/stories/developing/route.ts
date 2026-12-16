import { handler, json } from "@/server/http";
import { breakingAndDeveloping } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async () => json(await breakingAndDeveloping(), { cache: "public" }));
