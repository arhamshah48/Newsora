import type { NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { sql } from "@/server/db";
import { requireAdmin } from "@/server/admin";
import { activity, ActivityQuery } from "@/server/adminData";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** The activity log, newest first, filtered by person, kind or text; ?before= pages back. */
export const GET = handler(async (req: NextRequest) => {
  const admin = await requireAdmin(req, false);
  if (admin instanceof Response) return admin;
  const parsed = ActivityQuery.safeParse(Object.fromEntries(
    [...req.nextUrl.searchParams.entries()].filter(([, v]) => v !== "")));
  if (!parsed.success) return json({ error: "Invalid filter" }, { status: 400 });
  return json(await activity(sql(), parsed.data), { cache: "none" });
});
