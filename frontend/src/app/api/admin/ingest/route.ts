import type { NextRequest } from "next/server";
import { handler, isAdmin, json } from "@/server/http";
import { runPipeline } from "@/server/pipeline";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/** Runs a full pass over every active source (ignores per-source intervals). */
export const POST = handler(async (req: NextRequest) => {
  if (!isAdmin(req)) return json({ error: "Forbidden" }, { status: 403 });
  return json(await runPipeline({ budgetMs: 270_000, all: true, job: "admin" }));
});
