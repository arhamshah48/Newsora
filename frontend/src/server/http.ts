import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { config } from "./config";
import { NotFoundError } from "./queries";

/** Shared helpers for API route handlers: JSON responses, validation, best-effort rate limiting, secrets. */

export class BadRequest extends Error {}

const windows = new Map<string, { minute: number; count: number }>();

/**
 * Per-instance fixed-window limiter. Serverless instances do not share memory, so this only blunts
 * bursts against one instance; Vercel's firewall is the real edge protection.
 */
function rateLimited(req: NextRequest): boolean {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const minute = Math.floor(Date.now() / 60_000);
  const w = windows.get(ip);
  const next = !w || w.minute !== minute ? { minute, count: 1 } : { minute, count: w.count + 1 };
  windows.set(ip, next);
  if (windows.size > 20_000) for (const [k, v] of windows) if (v.minute !== minute) windows.delete(k);
  return next.count > config.rateLimitPerMinute;
}

export function json(body: unknown, init: { status?: number; cache?: "public" | "collected" | "static" | "none" } = {}) {
  const res = NextResponse.json(body, { status: init.status ?? 200 });
  if (init.cache === "static") {
    // Reference data that changes rarely (categories, countries, publishers): the browser keeps it
    // for 10 minutes and may show a stale copy for a day while it fetches a fresh one.
    res.headers.set("Cache-Control", "private, max-age=600, stale-while-revalidate=86400");
  } else if (init.cache === "public") {
    // Browsers always revalidate (so polling sees fresh data); the edge CDN may hold responses briefly.
    res.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
    res.headers.set("CDN-Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
  } else if (init.cache === "collected") {
    // Large data that only changes when a collection run finishes (every 5 minutes): the edge holds it longer.
    res.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
    res.headers.set("CDN-Cache-Control", "public, s-maxage=120, stale-while-revalidate=60");
  } else {
    res.headers.set("Cache-Control", "no-store");
  }
  return res;
}

const error = (status: number, message: string) => json({ error: message }, { status });

/** Wraps a handler with rate limiting and uniform error responses (no stack traces or internals leak). */
export function handler<C>(fn: (req: NextRequest, ctx: C) => Promise<Response>) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    if (rateLimited(req)) {
      const r = error(429, "Too many requests");
      r.headers.set("Retry-After", "60");
      return r;
    }
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof NotFoundError) return error(404, e.message);
      if (e instanceof BadRequest) return error(400, e.message);
      console.error(`${req.method} ${req.nextUrl.pathname} failed`, e);
      return error(503, "The news service is temporarily unavailable");
    }
  };
}

// ---------------------------------------------------------------- validation

const SLUG = /^[a-z-]{2,40}$/;
const ISO = /^[A-Za-z]{2}$/;

export function slugParam(v: string | null, name = "slug"): string | null {
  if (v == null || v === "") return null;
  if (!SLUG.test(v)) throw new BadRequest(`Invalid ${name}`);
  return v;
}
export function isoParam(v: string | null): string | null {
  if (v == null || v === "") return null;
  if (!ISO.test(v)) throw new BadRequest("Invalid country");
  return v.toUpperCase();
}
/** A comma-separated list of country codes (the reader's preferred countries), or null for everywhere. */
export function countriesParam(v: string | null): string[] | null {
  if (v == null || v === "") return null;
  const list = [...new Set(v.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean))];
  if (list.length > 12 || !list.every((c) => ISO.test(c))) throw new BadRequest("Invalid countries");
  return list.sort();
}
export function intParam(v: string | null, def: number, min: number, max: number): number {
  if (v == null || v === "") return def;
  if (!/^-?\d{1,6}$/.test(v)) throw new BadRequest("Invalid number");
  return Math.max(min, Math.min(max, Number(v)));
}
export function idParam(v: string): number {
  if (!/^\d{1,15}$/.test(v)) throw new NotFoundError("Not found");
  return Number(v);
}
export function enumParam<T extends string>(v: string | null, allowed: readonly T[], def: T): T {
  if (v == null || v === "") return def;
  if (!(allowed as readonly string[]).includes(v)) throw new BadRequest("Invalid parameter");
  return v as T;
}
export function dateParam(v: string | null, endOfDay: boolean): Date | null {
  if (v == null || v === "") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new BadRequest("Invalid date");
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new BadRequest("Invalid date");
  return endOfDay ? new Date(d.getTime() + 24 * 3600_000) : d;
}

// ---------------------------------------------------------------- secrets

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8"), y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Scheduler calls (Vercel Cron, Supabase pg_cron) send `Authorization: Bearer <CRON_SECRET>`. */
export function isCronAuthorized(req: NextRequest): boolean {
  const secret = config.cronSecret;
  if (!secret || secret.length < 16) return false;
  return safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`);
}

/** Operator endpoints are disabled unless ADMIN_TOKEN is set; requests send it in X-Admin-Token. */
export function isAdmin(req: NextRequest): boolean {
  const token = config.adminToken;
  if (!token || token.length < 16) return false;
  return safeEqual(req.headers.get("x-admin-token") ?? "", token);
}
