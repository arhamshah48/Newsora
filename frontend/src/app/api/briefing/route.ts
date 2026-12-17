import type { NextRequest } from "next/server";
import { BadRequest, handler, json } from "@/server/http";
import { briefing, BriefingRequest } from "@/server/briefing";
import { isAdminSession, sameOrigin } from "@/server/auth";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

/** Suggestions for the daily briefing (signed-in only). POST because the location list travels in the body. */
export const POST = handler(async (req: NextRequest) => {
  if (!isAdminSession(req)) return json({ error: "Sign in to use the daily briefing" }, { status: 401 });
  if (!sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  const parsed = BriefingRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid locations");
  return json(await briefing(parsed.data));
});
