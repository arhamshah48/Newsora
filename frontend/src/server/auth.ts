import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { sql } from "./db";
import { sha256 } from "./text";

/*
 * Single-administrator sign-in. The password lives only in the ADMIN_PASSWORD environment variable
 * (set it in Vercel as a Sensitive variable). A signed-in browser holds an HttpOnly, SameSite=Strict
 * cookie carrying an expiry and an HMAC whose key is derived from the password, so changing the
 * password signs every browser out. Failed attempts are throttled per IP and globally in Postgres,
 * because serverless instances share no memory.
 */

export const SESSION_COOKIE = "wnp_admin";
const SESSION_DAYS = 30;
const MIN_PASSWORD_LENGTH = 12;
const MAX_FAILS_PER_IP = 8;       // per 15 minutes
const MAX_FAILS_GLOBAL = 60;      // per 15 minutes, all IPs together

const password = () => process.env.ADMIN_PASSWORD ?? "";
export const adminConfigured = () => password().length >= MIN_PASSWORD_LENGTH;

const sessionKey = () => createHmac("sha256", "wnp-admin-session-v1").update(password(), "utf8").digest();
const sign = (payload: string) => createHmac("sha256", sessionKey()).update(payload, "utf8").digest("base64url");

function safeEqual(a: string | Buffer, b: string | Buffer): boolean {
  const x = Buffer.isBuffer(a) ? a : Buffer.from(a, "utf8");
  const y = Buffer.isBuffer(b) ? b : Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Compares digests so the comparison takes the same time whatever the input length. */
export function passwordMatches(candidate: string): boolean {
  if (!adminConfigured()) return false;
  const digest = (s: string) => createHmac("sha256", "wnp-admin-compare").update(s, "utf8").digest();
  return safeEqual(digest(candidate), digest(password()));
}

export function isAdminSession(req: NextRequest): boolean {
  if (!adminConfigured()) return false;
  const value = req.cookies.get(SESSION_COOKIE)?.value ?? "";
  const m = /^v1\.(\d{10,16})\.([A-Za-z0-9_-]{43})$/.exec(value);
  if (!m) return false;
  if (Number(m[1]) < Date.now()) return false;
  return safeEqual(m[2], sign(`v1.${m[1]}`));
}

export function setSessionCookie(res: NextResponse): void {
  const exp = Date.now() + SESSION_DAYS * 24 * 3600_000;
  res.cookies.set(SESSION_COOKIE, `v1.${exp}.${sign(`v1.${exp}`)}`, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", expires: new Date(exp),
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
}

/**
 * Requests that change state must come from this site's own pages. SameSite=Strict already keeps the
 * cookie off cross-site requests; this also rejects requests whose Origin names another site.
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

const ipHash = (req: NextRequest) => {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return sha256(`wnp-login|${ip}`);
};

/** True when this IP, or everyone together, has failed too often in the last 15 minutes. */
export async function loginThrottled(req: NextRequest): Promise<boolean> {
  const db = sql();
  const [r] = await db<{ ip: number; total: number }[]>`
    select count(*) filter (where ip_hash = ${ipHash(req)})::int as ip, count(*)::int as total
    from admin_login_attempt where at > now() - interval '15 minutes'`;
  return r.ip >= MAX_FAILS_PER_IP || r.total >= MAX_FAILS_GLOBAL;
}

export async function recordFailedLogin(req: NextRequest): Promise<void> {
  const db = sql();
  await db`insert into admin_login_attempt (ip_hash) values (${ipHash(req)})`;
  await db`delete from admin_login_attempt where at < now() - interval '1 day'`;
}
