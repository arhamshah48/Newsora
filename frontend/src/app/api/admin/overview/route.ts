import type { NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { sql } from "@/server/db";
import { requireAdmin } from "@/server/admin";
import { overview } from "@/server/adminData";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Totals and the site-wide switches. */
export const GET = handler(async (req: NextRequest) => {
  const admin = await requireAdmin(req, false);
  if (admin instanceof Response) return admin;
  return json(await overview(sql()), { cache: "none" });
});
