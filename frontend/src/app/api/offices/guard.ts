import type { NextRequest } from "next/server";
import { json } from "@/server/http";
import { isAdminSession, sameOrigin } from "@/server/auth";

/** Office endpoints are for the signed-in administrator only; writes must also come from this site. */
export function guard(req: NextRequest, write: boolean): Response | null {
  if (!isAdminSession(req)) return json({ error: "Sign in as admin to manage saved offices" }, { status: 401 });
  if (write && !sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  return null;
}
