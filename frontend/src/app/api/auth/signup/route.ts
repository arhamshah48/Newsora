import { after, type NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { authConfigured, LIMIT_MINUTES, recordAttempt, sameOrigin, siteOrigin, supabase, throttled, tooMany } from "@/server/auth";
import { authMessage, NewAccount } from "@/server/authFlows";
import { logActivity, signupsOpen } from "@/server/entitlements";
import { sendWelcome } from "@/server/welcome";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Creates an account and sends the confirmation email. The reply is the same whether or not the address already
 * has an account, so the form can't be used to find out who has one.
 */
export const POST = handler(async (req: NextRequest) => {
  if (!authConfigured()) return json({ error: "Accounts aren't set up on this site" }, { status: 404 });
  if (!sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  if (await throttled(req, "signup")) return tooMany(LIMIT_MINUTES("signup"));
  const parsed = NewAccount.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const pw = parsed.error.issues.find((i) => i.path[0] === "password");
    return json({ error: pw ? pw.message : "Enter a valid email address." }, { status: 400 });
  }
  if (!(await signupsOpen())) return json({ error: "New accounts are closed for now." }, { status: 403 });
  await recordAttempt(req, "signup");
  const { data, error } = await (await supabase()).auth.signUp({
    ...parsed.data, options: { emailRedirectTo: `${siteOrigin(req)}/auth/callback?next=/` },
  });
  if (error) {
    const m = authMessage(error);
    if (m.status === 503) console.error("Sign-up email failed", error.code ?? error.message);
    return json({ error: m.error }, { status: m.status });
  }
  await logActivity({ id: data.user?.id, email: parsed.data.email }, "signup");
  // With email confirmation turned off, Supabase signs the person in straight away.
  if (data.session && data.user) {
    const u = data.user;
    // After the reply, so the person isn't kept waiting on the mail server.
    after(() => sendWelcome({ id: u.id, email: u.email, createdAt: u.created_at }));
  }
  if (data.session) return json({ signedIn: true, user: { email: data.user?.email ?? null } }, { status: 201 });
  return json({ signedIn: false, checkEmail: true }, { status: 201 });
});
