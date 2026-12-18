import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { handler, json } from "@/server/http";
import { sql } from "@/server/db";
import { forgetEntitlements, logActivity, requireAdmin } from "@/server/admin";
import { Banner, Look } from "@/lib/siteConfig";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const Body = z.discriminatedUnion("key", [
  z.object({ key: z.literal("look"), value: Look }),
  z.object({ key: z.literal("banner"), value: Banner }),
]);

/** Save the site's look or its announcement banner. */
export const PUT = handler(async (req: NextRequest) => {
  const admin = await requireAdmin(req, true);
  if (admin instanceof Response) return admin;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message;
    return json({ error: msg && msg.length < 120 ? msg : "Check the settings and try again." }, { status: 400 });
  }
  const { key } = parsed.data;
  const value = key === "banner"
    // A new version whenever the text changes, so readers who closed the old banner see the new one.
    ? { ...parsed.data.value, version: await bannerVersion(parsed.data.value.text) }
    : parsed.data.value;
  await sql()`insert into site_config (key, value, updated_by) values (${key}, ${sql().json(value)}, ${admin.email})
              on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by`;
  forgetEntitlements();
  revalidatePath("/", "layout");
  await logActivity(admin, "admin_site_look", key === "look" ? "Changed the site's look"
    : parsed.data.value.active ? `Banner on: ${parsed.data.value.text.slice(0, 120)}` : "Banner off");
  return json({ ok: true, value });
});

async function bannerVersion(text: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Buffer.from(d).toString("hex").slice(0, 16);
}
