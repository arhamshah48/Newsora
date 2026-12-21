import { after, NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { authConfigured, siteOrigin, supabase } from "@/server/auth";
import { safeNext } from "@/server/authFlows";
import { logActivity, signupsOpen } from "@/server/entitlements";
import { sendWelcome } from "@/server/welcome";
import type { User } from "@supabase/supabase-js";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const OTP_TYPES: EmailOtpType[] = ["signup", "email", "recovery", "invite", "magiclink", "email_change"];

/**
 * Where email links and Google send people back. Finishes the sign-in and goes on to `next` (a same-site path).
 * If the link can't be used here (opened in another browser, expired, already used), the sign-in page explains.
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const origin = siteOrigin(req);
  const next = safeNext(p.get("next"));
  const fail = (notice: string) => NextResponse.redirect(new URL(`/signin?notice=${notice}`, origin), { status: 303 });
  if (!authConfigured()) return fail("unavailable");
  if (p.get("error")) return fail(p.get("error_code") === "otp_expired" ? "expired" : "failed");

  const sb = await supabase();
  const code = p.get("code");
  const tokenHash = p.get("token_hash");
  const type = p.get("type") as EmailOtpType | null;
  let user: User | null = null;
  let how = "";
  try {
    if (code && /^[\w-]{8,200}$/.test(code)) {
      const { data, error } = await sb.auth.exchangeCodeForSession(code);
      user = data?.user ?? null;
      how = user?.app_metadata?.provider === "google" ? "Google" : "an email link";
      // A confirmation link opened in a different browser can't finish the sign-in here, but the address is
      // confirmed by then: say so, and ask the person to sign in.
      if (error) return fail(next === "/account/password" ? "expired" : "confirmed");
    } else if (tokenHash && type && OTP_TYPES.includes(type) && /^[\w-]{8,200}$/.test(tokenHash)) {
      const { data, error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
      user = data?.user ?? null;
      how = type === "recovery" ? "a password-reset link" : "an email link";
      if (error) return fail("expired");
    } else {
      return fail("failed");
    }
  } catch {
    return fail("failed");
  }
  if (user) {
    // A brand-new Google account while new accounts are closed: undo the sign-in.
    const isNew = Date.now() - new Date(user.created_at).getTime() < 5 * 60_000;
    if (isNew && how === "Google" && !(await signupsOpen())) {
      await sb.auth.signOut({ scope: "local" }).catch(() => undefined);
      return fail("closed");
    }
    await logActivity({ id: user.id, email: user.email }, isNew && how === "Google" ? "signup" : "signin", how);
    // New Google accounts, and email accounts confirmed by link: the welcome email (sent once per account).
    const u = user;
    after(() => sendWelcome({ id: u.id, email: u.email, createdAt: u.created_at }));
  }
  return NextResponse.redirect(new URL(next, origin), { status: 303 });
}
