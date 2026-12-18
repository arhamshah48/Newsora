import { z } from "zod";
import type { Sql } from "./db";
import { isAdminEmail } from "./entitlements";
import { ACCESS, FEATURE_KEYS, SIGNUPS } from "@/lib/features";
import { parseSite, type SiteConfig } from "@/lib/siteConfig";

/** Data for the admin page. Every function here is called only after requireAdmin. */

export interface Person {
  id: string; email: string | null; createdAt: string; lastSignInAt: string | null; confirmed: boolean; provider: string;
  admin: boolean; countries: string[]; overrides: Record<string, boolean>; lastSeenAt: string | null; events7d: number;
  groupId: number | null;
}

export async function people(db: Sql): Promise<Person[]> {
  const rows = await db<{
    id: string; email: string | null; created_at: Date; last_sign_in_at: Date | null; confirmed: boolean; provider: string;
    countries: string[] | null; overrides: Record<string, boolean> | null; last_seen: Date | null; events7d: number;
    group_id: number | null;
  }[]>`
    select u.id, u.email, u.created_at, u.last_sign_in_at, u.confirmed, u.provider, p.countries, m.group_id,
           (select jsonb_object_agg(f.key, f.enabled) from user_feature f where f.user_id = u.id) as overrides,
           (select max(a.at) from activity a where a.user_id = u.id) as last_seen,
           (select count(*)::int from activity a where a.user_id = u.id and a.at > now() - interval '7 days') as events7d
    from admin_people() u
    left join user_profile p on p.user_id = u.id
    left join group_member m on m.user_id = u.id`;
  return rows.map((r) => ({
    id: r.id, email: r.email, createdAt: r.created_at.toISOString(), lastSignInAt: r.last_sign_in_at?.toISOString() ?? null,
    confirmed: r.confirmed, provider: r.provider, admin: isAdminEmail(r.email), countries: r.countries ?? [],
    overrides: r.overrides ?? {}, lastSeenAt: r.last_seen?.toISOString() ?? null, events7d: r.events7d,
    groupId: r.group_id,
  }));
}

export interface Group { id: number; name: string; color: string; members: number; features: Record<string, boolean> }

export async function groups(db: Sql): Promise<Group[]> {
  const rows = await db<{ id: number; name: string; color: string; members: number; features: Record<string, boolean> | null }[]>`
    select g.id, g.name, g.color,
           (select count(*)::int from group_member m where m.group_id = g.id) as members,
           (select jsonb_object_agg(f.key, f.enabled) from group_feature f where f.group_id = g.id) as features
    from user_group g order by g.name`;
  return rows.map((r) => ({ ...r, features: r.features ?? {} }));
}

export async function siteLook(db: Sql): Promise<SiteConfig> {
  const rows = await db<{ key: string; value: unknown }[]>`select key, value from site_config`;
  return parseSite(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}

export async function overview(db: Sql) {
  const [[c], site, grp, config] = await Promise.all([
    db<{ people: number; active24h: number; signups7d: number; events24h: number; failed24h: number }[]>`
      select (select count(*)::int from admin_people()) as people,
             (select count(distinct user_id)::int from activity where at > now() - interval '24 hours' and user_id is not null) as active24h,
             (select count(*)::int from admin_people() where created_at > now() - interval '7 days') as signups7d,
             (select count(*)::int from activity where at > now() - interval '24 hours') as events24h,
             (select count(*)::int from activity where kind = 'signin_failed' and at > now() - interval '24 hours') as failed24h`,
    db<{ key: string; enabled: boolean; updated_at: Date; updated_by: string | null }[]>`select * from feature_setting`,
    groups(db),
    siteLook(db),
  ]);
  return { counts: c, groups: grp, config, site: Object.fromEntries(site.map((s) => [s.key, { enabled: s.enabled, updatedAt: s.updated_at.toISOString(), updatedBy: s.updated_by }])) };
}

export const ActivityQuery = z.object({
  user: z.string().uuid().optional(),
  kind: z.string().regex(/^[a-z_]{2,40}$/).optional(),
  q: z.string().trim().max(100).optional(),
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(60),
});

export async function activity(db: Sql, p: z.infer<typeof ActivityQuery>) {
  const like = p.q ? `%${p.q.replace(/[\\%_]/g, (m) => `\\${m}`)}%` : null;
  const rows = await db<{ id: number; at: Date; user_id: string | null; email: string | null; kind: string; detail: string | null }[]>`
    select id, at, user_id, email, kind, detail from activity
    where true
      ${p.user ? db`and user_id = ${p.user}` : db``}
      ${p.kind ? db`and kind = ${p.kind}` : db``}
      ${like ? db`and (email ilike ${like} or detail ilike ${like})` : db``}
      ${p.before ? db`and id < ${p.before}` : db``}
    order by id desc limit ${p.limit + 1}`;
  const more = rows.length > p.limit;
  return {
    items: rows.slice(0, p.limit).map((r) => ({ id: r.id, at: r.at.toISOString(), userId: r.user_id, email: r.email, kind: r.kind, detail: r.detail })),
    next: more ? rows[p.limit - 1].id : null,
  };
}

export const SiteSwitch = z.object({ key: z.enum([SIGNUPS, ...FEATURE_KEYS] as [string, ...string[]]), enabled: z.boolean() });
export const PersonSwitch = z.object({ key: z.enum([ACCESS, ...FEATURE_KEYS] as [string, ...string[]]), enabled: z.boolean().nullable() });

const Key = z.enum(FEATURE_KEYS as [string, ...string[]]);
export const GroupSwitch = z.object({ key: Key, enabled: z.boolean().nullable() });
export const GroupFields = z.object({
  name: z.string().trim().min(1).max(40),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});
export const PersonGroup = z.object({ group: z.number().int().positive().nullable() });
