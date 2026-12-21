import { handler, json } from "@/server/http";
import { categories } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async () => json(await categories(), { cache: "static" }));
