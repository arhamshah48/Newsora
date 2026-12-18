import type { NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { authConfigured, currentUser, sameOrigin, supabase } from "@/server/auth";
import { googleEnabled } from "@/server/authFlows";
import { entitlements, isAdminEmail, logActivity } from "@/server/entitlements";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Whether accounts are available here, which sign-in methods are on, and who is signed in. */
export const GET = handler(async () => {
  const [user, google] = await Promise.all([currentUser(), googleEnabled()]);
  if (!user) return json({ configured: authConfigured(), google, user: null });
  // What this person may use (so the app can hide switched-off features) and whether they're an admin.
  const ent = await entitlements(user.id, user.email).catch(() => null);
  return json({ configured: authConfigured(), google,
                user: { email: user.email, admin: isAdminEmail(user.email), features: ent?.features ?? null } });
});

/** Sign out of this browser. */
export const DELETE = handler(async (req: NextRequest) => {
  if (!sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  const me = await currentUser();
  if (me) await logActivity(me, "signout");
  if (authConfigured()) await (await supabase()).auth.signOut({ scope: "local" }).catch(() => undefined);
  return json({ configured: authConfigured(), google: await googleEnabled(), user: null });
});
