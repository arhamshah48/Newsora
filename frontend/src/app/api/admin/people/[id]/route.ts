import type { NextRequest } from "next/server";
import { z } from "zod";
import { handler, json } from "@/server/http";
import { sql } from "@/server/db";
import { forgetEntitlements, isAdminEmail, logActivity, requireAdmin } from "@/server/admin";
import { PersonGroup, PersonSwitch } from "@/server/adminData";
import { featureLabel } from "@/lib/features";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Set one person's override for a feature (or 'access', the whole account); null goes back to the site-wide switch. */
export const PUT = handler(async (req: NextRequest, ctx: Ctx) => {
  const admin = await requireAdmin(req, true);
  if (admin instanceof Response) return admin;
  const id = z.string().uuid().safeParse((await ctx.params).id);
  const body = await req.json().catch(() => null);
  const parsed = PersonSwitch.safeParse(body);
  const grp = PersonGroup.safeParse(body);
  if (!id.success || (!parsed.success && !grp.success)) return json({ error: "Invalid change" }, { status: 400 });
  const db = sql();
  const [person] = await db<{ email: string | null }[]>`select email from admin_people() where id = ${id.data}`;
  if (!person) return json({ error: "No such account" }, { status: 404 });
  if (!parsed.success && grp.success) {
    const g = grp.data.group;
    if (g === null) await db`delete from group_member where user_id = ${id.data}`;
    else {
      const [found] = await db<{ name: string }[]>`select name from user_group where id = ${g}`;
      if (!found) return json({ error: "No such group" }, { status: 404 });
      await db`insert into group_member (user_id, group_id) values (${id.data}, ${g})
               on conflict (user_id) do update set group_id = excluded.group_id, added_at = now()`;
    }
    forgetEntitlements(id.data);
    const [named] = g === null ? [] : await db<{ name: string }[]>`select name from user_group where id = ${g}`;
    await logActivity(admin, "admin_person_group", `${person.email ?? id.data}: ${named ? `moved to ${named.name}` : "removed from their group"}`);
    return json({ ok: true });
  }
  if (!parsed.success) return json({ error: "Invalid change" }, { status: 400 });
  const { key, enabled } = parsed.data;
  if (key === "access" && enabled === false && isAdminEmail(person.email)) {
    return json({ error: "Admins can't be paused. Remove them from ADMIN_EMAILS first." }, { status: 400 });
  }
  if (enabled === null) await db`delete from user_feature where user_id = ${id.data} and key = ${key}`;
  else await db`insert into user_feature (user_id, key, enabled, updated_by) values (${id.data}, ${key}, ${enabled}, ${admin.email})
                on conflict (user_id, key) do update set enabled = excluded.enabled, updated_at = now(), updated_by = excluded.updated_by`;
  forgetEntitlements(id.data);
  const what = key === "access" ? (enabled === false ? "account paused" : "account active")
    : `${featureLabel(key)} ${enabled === null ? "back to the default" : enabled ? "on" : "off"}`;
  await logActivity(admin, "admin_person_switch", `${person.email ?? id.data}: ${what}`);
  return json({ ok: true });
});
