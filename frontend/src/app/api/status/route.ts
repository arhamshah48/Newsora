import { handler, json } from "@/server/http";
import { status } from "@/server/status";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async () => json(await status()));
