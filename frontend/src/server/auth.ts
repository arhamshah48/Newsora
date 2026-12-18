import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { config } from "./config";
import { sql } from "./db";
import { json } from "./http";
import { sha256 } from "./text";

/*
 * User accounts, through Supabase Auth. Every call to Supabase is made here on the server: browsers only ever talk
 * to this site. The session lives in HttpOnly, SameSite=Lax cookies that @supabase/ssr refreshes as needed (Lax so
 * the Google and email-link redirects can complete). Requests that change anything must also come from this site's
 * own pages (sameOrigin). Sign-in, sign-up and reset attempts are throttled per IP in Postgres, because every
 * request reaches Supabase from this server's address, so Supabase's own per-IP limits can't tell visitors apart.
 */

export interface SessionUser { id: string; email: string | null }

export const authConfigured = () => !!(config.supabaseUrl && config.supabaseKey);

export async function supabase() {
  const store = await cookies();
  return createServerClient(config.supabaseUrl, config.supabaseKey, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, { ...options, httpOnly: true });
        } catch { /* read-only context (a page render): the next API call refreshes the cookies instead */ }
      },
    },
    auth: { flowType: "pkce", autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** The signed-in person, verified with Supabase (the token's signature, or Supabase itself), or null. */
export async function currentUser(): Promise<SessionUser | null> {
  if (!authConfigured()) return null;
  const store = await cookies();
  if (!store.getAll().some((c) => c.name.startsWith("sb-"))) return null; // no session cookie: skip the round trip
  try {
    const { data, error } = await (await supabase()).auth.getClaims();
    const c = data?.claims;
    if (error || !c?.sub || typeof c.sub !== "string") return null;
    if (!/^[0-9a-f-]{36}$/i.test(c.sub)) return null;
    return { id: c.sub, email: typeof c.email === "string" ? c.email : null };
  } catch {
    return null;
  }
}

/**
 * For routes that need an account: the user, or the response to send instead. Writes must also come from this
 * site's own pages, so another site can't drive a signed-in browser.
 */
export async function requireUser(req: NextRequest, write: boolean, message = "Sign in to use this"): Promise<SessionUser | Response> {
  if (write && !sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  const user = await currentUser();
  return user ?? json({ error: message }, { status: 401 });
}

/**
 * Requests that change state must come from this site's own pages. This rejects requests whose Origin names
 * another site, or that carry no Origin at all.
 */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** This site's address, for links in emails and the Google redirect (Supabase also checks it against its allow list). */
export function siteOrigin(req: NextRequest): string {
  return config.siteUrl || req.nextUrl.origin;
}

export type AttemptKind = "signin" | "signup" | "reset";
const LIMITS: Record<AttemptKind, { perIp: number; global: number; minutes: number }> = {
  signin: { perIp: 10, global: 200, minutes: 15 },   // failed sign-ins
  signup: { perIp: 5, global: 60, minutes: 60 },     // accounts created
  reset: { perIp: 5, global: 60, minutes: 60 },      // reset emails requested
};

const ipHash = (req: NextRequest) => {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return sha256(`wnp-login|${ip}`);
};

/** True when this IP, or everyone together, has hit the limit for this kind of attempt. */
export async function throttled(req: NextRequest, kind: AttemptKind): Promise<boolean> {
  const l = LIMITS[kind];
  const [r] = await sql()<{ ip: number; total: number }[]>`
    select count(*) filter (where ip_hash = ${ipHash(req)})::int as ip, count(*)::int as total
    from admin_login_attempt where kind = ${kind} and at > now() - make_interval(mins => ${l.minutes})`;
  return r.ip >= l.perIp || r.total >= l.global;
}

export async function recordAttempt(req: NextRequest, kind: AttemptKind): Promise<void> {
  const db = sql();
  await db`insert into admin_login_attempt (ip_hash, kind) values (${ipHash(req)}, ${kind})`;
  await db`delete from admin_login_attempt where at < now() - interval '1 day'`;
}

export function tooMany(minutes: number) {
  const r = json({ error: `Too many attempts. Try again in ${minutes} minutes.` }, { status: 429 });
  r.headers.set("Retry-After", String(minutes * 60));
  return r;
}
export const LIMIT_MINUTES = (k: AttemptKind) => LIMITS[k].minutes;
