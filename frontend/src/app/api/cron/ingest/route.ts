import type { NextRequest } from "next/server";
import { handler, isCronAuthorized, json } from "@/server/http";
import { runPipeline } from "@/server/pipeline";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Called every few minutes by Supabase pg_cron (via pg_net) and daily by Vercel Cron as a backstop.
 * Requires `Authorization: Bearer <CRON_SECRET>`. Does whatever is due; safe to call often.
 */
async function run(req: NextRequest) {
  if (!isCronAuthorized(req)) return json({ error: "Unauthorized" }, { status: 401 });
  return json(await runPipeline({ budgetMs: 270_000, job: "scheduled" }));
}

export const GET = handler(run);
export const POST = handler(run);
