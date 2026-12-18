import type { NextRequest } from "next/server";
import { json } from "./http";
import { currentUser, sameOrigin, type SessionUser } from "./auth";
import { isAdminEmail, logActivity } from "./entitlements";

export * from "./entitlements";

/** For admin APIs: the admin, or the response to send instead (writes must come from this site's pages). */
export async function requireAdmin(req: NextRequest, write: boolean): Promise<SessionUser | Response> {
  if (write && !sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  const user = await currentUser();
  if (!user) return json({ error: "Sign in to use Newsora" }, { status: 401 });
  if (!isAdminEmail(user.email)) return json({ error: "Not found" }, { status: 404 });
  return user;
}

/** Log for the signed-in person, if any. */
export async function logFor(kind: string, detail?: string | null) {
  const user = await currentUser();
  if (user) await logActivity(user, kind, detail);
}
