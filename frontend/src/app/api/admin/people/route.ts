import type { NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { sql } from "@/server/db";
import { requireAdmin } from "@/server/admin";
import { people } from "@/server/adminData";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Everyone with an account, with their countries, overrides and recent activity. */
export const GET = handler(async (req: NextRequest) => {
  const admin = await requireAdmin(req, false);
  if (admin instanceof Response) return admin;
  return json({ people: await people(sql()) }, { cache: "none" });
});
