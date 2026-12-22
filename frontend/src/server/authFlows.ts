import { z } from "zod";
import { config } from "./config";
import { CountriesInput } from "./profile";

/** Inputs and error wording shared by the account routes. */

export const Email = z.string().trim().toLowerCase().email().max(254);
export const Password = z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters");
export const Credentials = z.object({ email: Email, password: z.string().min(1).max(200) });
/** A new account; the countries chosen on the Join form are optional (the welcome page asks for them otherwise). */
export const NewAccount = z.object({ email: Email, password: Password, countries: CountriesInput.shape.countries.optional() });

/** A same-site path to return to after a redirect, or "/". */
export function safeNext(v: unknown): string {
  return typeof v === "string" && /^\/(?![\/\\])[\w\-./?=&%#]*$/.test(v) && v.length <= 200 ? v : "/";
}

/** Turns Supabase's error into a message a person can act on, without echoing anything unexpected. */
export function authMessage(e: { message?: string; code?: string; status?: number } | null | undefined): { status: number; error: string } {
  const code = e?.code ?? "";
  const msg = (e?.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return { status: 401, error: "Wrong email or password." };
  if (code === "email_not_confirmed" || msg.includes("email not confirmed"))
    return { status: 403, error: "Confirm your email first. Open the link we sent you, then sign in." };
  if (code === "weak_password") return { status: 400, error: "Choose a stronger password: at least 8 characters, not a common one." };
  if (code === "same_password") return { status: 400, error: "That's your current password. Choose a new one." };
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || e?.status === 429)
    return { status: 429, error: "Too many requests right now. Try again in a few minutes." };
  if (code === "email_address_invalid" || code === "validation_failed") return { status: 400, error: "Enter a valid email address." };
  if (code === "user_already_exists" || code === "email_exists") return { status: 409, error: "That email already has an account. Sign in instead." };
  if (code === "signup_disabled") return { status: 403, error: "New accounts aren't being accepted right now." };
  if (code === "email_address_not_authorized" || msg.includes("not authorized") || msg.includes("sending") || msg.includes("smtp"))
    return { status: 503, error: "We couldn't send the email. Try again later." };
  console.warn("Unhandled auth error", code || "-", e?.status ?? "-");
  return { status: 400, error: "That didn't work. Try again." };
}

let googleCache: { at: number; on: boolean } | null = null;

/** Whether Google sign-in is turned on in Supabase (checked every 10 minutes). */
export async function googleEnabled(): Promise<boolean> {
  if (!config.supabaseUrl || !config.supabaseKey) return false;
  if (googleCache && Date.now() - googleCache.at < 600_000) return googleCache.on;
  try {
    const res = await fetch(`${config.supabaseUrl}/auth/v1/settings`, { headers: { apikey: config.supabaseKey }, signal: AbortSignal.timeout(4000) });
    const body = res.ok ? ((await res.json()) as { external?: { google?: boolean } }) : null;
    googleCache = { at: Date.now(), on: body?.external?.google === true };
  } catch {
    googleCache = { at: Date.now() - 540_000, on: googleCache?.on ?? false }; // retry in a minute
  }
  return googleCache.on;
}
