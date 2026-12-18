import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { authConfigured, siteOrigin, supabase } from "@/server/auth";
import { safeNext } from "@/server/authFlows";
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
  try {
    if (code && /^[\w-]{8,200}$/.test(code)) {
      const { error } = await sb.auth.exchangeCodeForSession(code);
      // A confirmation link opened in a different browser can't finish the sign-in here, but the address is
      // confirmed by then: say so, and ask the person to sign in.
      if (error) return fail(next === "/account/password" ? "expired" : "confirmed");
    } else if (tokenHash && type && OTP_TYPES.includes(type) && /^[\w-]{8,200}$/.test(tokenHash)) {
      const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
      if (error) return fail("expired");
    } else {
      return fail("failed");
    }
  } catch {
    return fail("failed");
  }
  return NextResponse.redirect(new URL(next, origin), { status: 303 });
}
