import { handler, json } from "@/server/http";
import { countries } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async () => json(countries(), { cache: "static" }));
