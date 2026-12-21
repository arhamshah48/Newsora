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
    -- Aggregate each related table once and join, instead of three sub-queries per person.
    with ov as (select user_id, jsonb_object_agg(key, enabled) as overrides from user_feature group by user_id),
         act as (select user_id, max(at) as last_seen,
                        count(*) filter (where at > now() - interval '7 days')::int as events7d
                 from activity where user_id is not null group by user_id)
    select u.id, u.email, u.created_at, u.last_sign_in_at, u.confirmed, u.provider, p.countries, m.group_id,
           ov.overrides, act.last_seen, coalesce(act.events7d, 0) as events7d
    from admin_people() u
    left join user_profile p on p.user_id = u.id
    left join group_member m on m.user_id = u.id
    left join ov on ov.user_id = u.id
    left join act on act.user_id = u.id`;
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
    with mem as (select group_id, count(*)::int as n from group_member group by group_id),
         feat as (select group_id, jsonb_object_agg(key, enabled) as features from group_feature group by group_id)
    select g.id, g.name, g.color, coalesce(mem.n, 0) as members, feat.features
    from user_group g left join mem on mem.group_id = g.id left join feat on feat.group_id = g.id
    order by g.name`;
  return rows.map((r) => ({ ...r, features: r.features ?? {} }));
}

export async function siteLook(db: Sql): Promise<SiteConfig> {
  const rows = await db<{ key: string; value: unknown }[]>`select key, value from site_config`;
  return parseSite(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}

export async function overview(db: Sql) {
  const [[c], site, grp, config] = await Promise.all([
    db<{ people: number; active24h: number; signups7d: number; events24h: number; failed24h: number }[]>`
      -- admin_people() and the 24-hour activity window are each read once.
      with ppl as (select count(*)::int as people,
                          count(*) filter (where created_at > now() - interval '7 days')::int as signups7d from admin_people()),
           day as (select count(distinct user_id)::int as active24h, count(*)::int as events24h,
                          count(*) filter (where kind = 'signin_failed')::int as failed24h
                   from activity where at > now() - interval '24 hours')
      select ppl.people, day.active24h, ppl.signups7d, day.events24h, day.failed24h from ppl, day`,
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
