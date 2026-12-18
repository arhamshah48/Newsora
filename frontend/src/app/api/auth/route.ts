import type { NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { authConfigured, currentUser, sameOrigin, supabase } from "@/server/auth";
import { googleEnabled } from "@/server/authFlows";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Whether accounts are available here, which sign-in methods are on, and who is signed in. */
export const GET = handler(async () => {
  const [user, google] = await Promise.all([currentUser(), googleEnabled()]);
  return json({ configured: authConfigured(), google, user: user ? { email: user.email } : null });
});

/** Sign out of this browser. */
export const DELETE = handler(async (req: NextRequest) => {
  if (!sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  if (authConfigured()) await (await supabase()).auth.signOut({ scope: "local" }).catch(() => undefined);
  return json({ configured: authConfigured(), google: await googleEnabled(), user: null });
});
