import { sql } from "./db";
import { ACCESS, FEATURE_KEYS, SIGNUPS, type FeatureMap } from "@/lib/features";

/*
 * Who is an admin, what each person may use, and the activity log. No request or cookie handling here, so the
 * middleware can use it too.
 *
 * Admins are the accounts whose email is listed in the ADMIN_EMAILS setting (comma-separated) on the server.
 * There is no separate admin password: an admin signs in like anyone else, with their own account, and the
 * email on that account must be confirmed (Supabase won't sign in an unconfirmed email).
 */

export function adminEmails(): Set<string> {
  return new Set((process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter((s) => s.includes("@")));
}

export const isAdminEmail = (email: string | null | undefined) => !!email && adminEmails().has(email.toLowerCase());

// ---------------------------------------------------------------- features

export interface Entitlements { access: boolean; features: FeatureMap }

const TTL = 20_000;
const g = globalThis as unknown as { __wnpFeat?: Map<string, { at: number; v: Entitlements }>; __wnpSite?: { at: number; v: Record<string, boolean> } };
const cache = (g.__wnpFeat ??= new Map());

/** Site-wide switches (a missing key is on). */
export async function siteSettings(fresh = false): Promise<Record<string, boolean>> {
  if (!fresh && g.__wnpSite && Date.now() - g.__wnpSite.at < TTL) return g.__wnpSite.v;
  const rows = await sql()<{ key: string; enabled: boolean }[]>`select key, enabled from feature_setting`;
  const v = Object.fromEntries(rows.map((r) => [r.key, r.enabled]));
  g.__wnpSite = { at: Date.now(), v };
  return v;
}

export const signupsOpen = async () => (await siteSettings())[SIGNUPS] !== false;

/** What one person may use: their override if any, else the site-wide switch, else on. Cached briefly per server. */
export async function entitlements(userId: string, email: string | null): Promise<Entitlements> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < TTL) return hit.v;
  const [site, own] = await Promise.all([
    siteSettings(),
    sql()<{ key: string; enabled: boolean }[]>`select key, enabled from user_feature where user_id = ${userId}`,
  ]);
  const mine = Object.fromEntries(own.map((r) => [r.key, r.enabled]));
  const features = Object.fromEntries(FEATURE_KEYS.map((k) => [k, mine[k] ?? site[k] ?? true])) as FeatureMap;
  // An admin can't be locked out of their own site.
  const v = { access: isAdminEmail(email) || mine[ACCESS] !== false, features };
  if (cache.size > 5000) cache.clear();
  cache.set(userId, { at: Date.now(), v });
  return v;
}

/** After an admin change: this server sees it at once; others within TTL. */
export function forgetEntitlements(userId?: string) {
  if (userId) cache.delete(userId); else cache.clear();
  g.__wnpSite = undefined;
}

// ---------------------------------------------------------------- activity

const clip = (s: string | null | undefined, n: number) => (s ? s.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, n) : null);

/** Record something a person did. Never throws: a failed log must not break what they were doing. */
export async function logActivity(who: { id?: string | null; email?: string | null } | null, kind: string, detail?: string | null) {
  try {
    if (!/^[a-z_]{2,40}$/.test(kind)) return;
    await sql()`insert into activity (user_id, email, kind, detail)
                values (${who?.id ?? null}, ${clip(who?.email?.toLowerCase(), 254)}, ${kind}, ${clip(detail, 500)})`;
  } catch (e) {
    console.error("activity log failed", e instanceof Error ? e.message : e);
  }
}

