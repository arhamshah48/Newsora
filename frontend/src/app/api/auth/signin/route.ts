import type { NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { authConfigured, LIMIT_MINUTES, recordAttempt, sameOrigin, supabase, throttled, tooMany } from "@/server/auth";
import { authMessage, Credentials } from "@/server/authFlows";
import { logActivity } from "@/server/entitlements";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = handler(async (req: NextRequest) => {
  if (!authConfigured()) return json({ error: "Accounts aren't set up on this site" }, { status: 404 });
  if (!sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  if (await throttled(req, "signin")) return tooMany(LIMIT_MINUTES("signin"));
  const parsed = Credentials.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Enter your email and password." }, { status: 400 });
  const { data, error } = await (await supabase()).auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    const m = authMessage(error);
    if (m.status === 401) {
      await recordAttempt(req, "signin");
      await logActivity({ email: parsed.data.email }, "signin_failed");
    }
    return json({ error: m.error }, { status: m.status });
  }
  await logActivity({ id: data.user.id, email: data.user.email }, "signin", "email and password");
  return json({ user: { email: data.user.email ?? null } });
});
