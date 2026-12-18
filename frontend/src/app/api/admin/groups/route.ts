import type { NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { sql } from "@/server/db";
import { logActivity, requireAdmin } from "@/server/admin";
import { GroupFields } from "@/server/adminData";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Make a new group. */
export const POST = handler(async (req: NextRequest) => {
  const admin = await requireAdmin(req, true);
  if (admin instanceof Response) return admin;
  const parsed = GroupFields.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Give the group a name of up to 40 characters and a colour." }, { status: 400 });
  const db = sql();
  const [{ n }] = await db<{ n: number }[]>`select count(*)::int as n from user_group`;
  if (n >= 50) return json({ error: "There can be at most 50 groups." }, { status: 400 });
  const [row] = await db<{ id: number }[]>`
    insert into user_group (name, color) values (${parsed.data.name}, ${parsed.data.color})
    on conflict (name) do nothing returning id`;
  if (!row) return json({ error: "There is already a group with that name." }, { status: 409 });
  await logActivity(admin, "admin_group", `Made the group ${parsed.data.name}`);
  return json({ ok: true, id: row.id });
});
