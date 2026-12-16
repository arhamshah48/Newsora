import { after } from "next/server";
import { handler, json } from "@/server/http";
import { claimManualRefresh, pipelineBusy, runPipeline } from "@/server/pipeline";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

/** Reader-requested check of the high-priority sources. Globally debounced to once per 2 minutes. */
export const POST = handler(async () => {
  const started = !(await pipelineBusy()) && (await claimManualRefresh());
  if (started) {
    after(async () => {
      try {
        await runPipeline({ budgetMs: 105_000, highOnly: true, all: true, job: "manual" });
      } catch (e) {
        console.error("manual refresh failed", e);
      }
    });
  }
  return json({
    started,
    message: started ? "Checking sources for new stories" : "Sources were checked recently; showing the latest stored news",
  });
});
