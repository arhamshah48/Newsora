import type { NextRequest } from "next/server";
import { handler, idParam, json } from "@/server/http";
import { sql } from "@/server/db";
import { forgetEntitlements, logActivity, requireAdmin } from "@/server/admin";
import { GroupFields, GroupSwitch } from "@/server/adminData";
import { featureLabel } from "@/lib/features";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

async function load(req: NextRequest, ctx: Ctx) {
  const admin = await requireAdmin(req, true);
  if (admin instanceof Response) return { error: admin };
  const id = idParam((await ctx.params).id);
  const [group] = await sql()<{ id: number; name: string }[]>`select id, name from user_group where id = ${id}`;
  if (!group) return { error: json({ error: "No such group" }, { status: 404 }) };
  return { admin, group };
}

/** Rename or recolour a group. */
export const PATCH = handler(async (req: NextRequest, ctx: Ctx) => {
  const r = await load(req, ctx);
  if (r.error) return r.error;
  const parsed = GroupFields.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Give the group a name of up to 40 characters and a colour." }, { status: 400 });
  const clash = await sql()`select 1 from user_group where name = ${parsed.data.name} and id <> ${r.group.id}`;
  if (clash.length) return json({ error: "There is already a group with that name." }, { status: 409 });
  await sql()`update user_group set name = ${parsed.data.name}, color = ${parsed.data.color} where id = ${r.group.id}`;
  if (parsed.data.name !== r.group.name) await logActivity(r.admin, "admin_group", `Renamed the group ${r.group.name} to ${parsed.data.name}`);
  return json({ ok: true });
});

/** Set the group's setting for one feature; null goes back to the site-wide switch. */
export const PUT = handler(async (req: NextRequest, ctx: Ctx) => {
  const r = await load(req, ctx);
  if (r.error) return r.error;
  const parsed = GroupSwitch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Unknown feature" }, { status: 400 });
  const { key, enabled } = parsed.data;
  const db = sql();
  if (enabled === null) await db`delete from group_feature where group_id = ${r.group.id} and key = ${key}`;
  else await db`insert into group_feature (group_id, key, enabled, updated_by) values (${r.group.id}, ${key}, ${enabled}, ${r.admin.email})
                on conflict (group_id, key) do update set enabled = excluded.enabled, updated_at = now(), updated_by = excluded.updated_by`;
  forgetEntitlements();
  await logActivity(r.admin, "admin_group_switch",
    `${r.group.name}: ${featureLabel(key)} ${enabled === null ? "back to the default" : enabled ? "on" : "off"}`);
  return json({ ok: true });
});

/** Delete a group. Its members go back to the site-wide switches (and their own overrides). */
export const DELETE = handler(async (req: NextRequest, ctx: Ctx) => {
  const r = await load(req, ctx);
  if (r.error) return r.error;
  await sql()`delete from user_group where id = ${r.group.id}`;
  forgetEntitlements();
  await logActivity(r.admin, "admin_group", `Deleted the group ${r.group.name}`);
  return json({ ok: true });
});
