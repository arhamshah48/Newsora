import type { NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { authConfigured, LIMIT_MINUTES, recordAttempt, sameOrigin, siteOrigin, supabase, throttled, tooMany } from "@/server/auth";
import { authMessage, Email } from "@/server/authFlows";
import { z } from "zod";
import { logActivity } from "@/server/entitlements";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Emails a password-reset link. Answers the same whether or not the address has an account. */
export const POST = handler(async (req: NextRequest) => {
  if (!authConfigured()) return json({ error: "Accounts aren't set up on this site" }, { status: 404 });
  if (!sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  if (await throttled(req, "reset")) return tooMany(LIMIT_MINUTES("reset"));
  const parsed = z.object({ email: Email }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Enter a valid email address." }, { status: 400 });
  await recordAttempt(req, "reset");
  await logActivity({ email: parsed.data.email }, "password_reset_requested");
  const { error } = await (await supabase()).auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteOrigin(req)}/auth/callback?next=/account/password`,
  });
  if (error) {
    const m = authMessage(error);
    if (m.status === 429 || m.status === 503) {
      if (m.status === 503) console.error("Reset email failed", error.code ?? error.message);
      return json({ error: m.error }, { status: m.status });
    }
  }
  return json({ ok: true });
});
