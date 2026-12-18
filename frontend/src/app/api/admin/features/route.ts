import type { NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { sql } from "@/server/db";
import { forgetEntitlements, logActivity, requireAdmin } from "@/server/admin";
import { SiteSwitch } from "@/server/adminData";
import { FEATURES } from "@/lib/features";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Switch a feature (or new sign-ups) on or off for everyone. */
export const PUT = handler(async (req: NextRequest) => {
  const admin = await requireAdmin(req, true);
  if (admin instanceof Response) return admin;
  const parsed = SiteSwitch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Unknown feature" }, { status: 400 });
  const { key, enabled } = parsed.data;
  await sql()`insert into feature_setting (key, enabled, updated_by) values (${key}, ${enabled}, ${admin.email})
              on conflict (key) do update set enabled = excluded.enabled, updated_at = now(), updated_by = excluded.updated_by`;
  forgetEntitlements();
  const label = FEATURES.find((f) => f.key === key)?.label ?? "New accounts";
  await logActivity(admin, "admin_site_switch", `${label} ${enabled ? "on" : "off"} for everyone`);
  return json({ ok: true });
});
