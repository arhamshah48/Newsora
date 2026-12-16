import type { NextRequest } from "next/server";
import { BadRequest, handler, json } from "@/server/http";
import { briefing, BriefingRequest } from "@/server/briefing";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

/** Suggestions for the daily office briefing. POST because the office list travels in the body. */
export const POST = handler(async (req: NextRequest) => {
  const parsed = BriefingRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid offices");
  return json(await briefing(parsed.data));
});
