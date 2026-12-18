import type { NextRequest } from "next/server";
import { z } from "zod";
import { handler, json } from "@/server/http";
import { requireUser, supabase } from "@/server/auth";
import { sql } from "@/server/db";
import { logActivity } from "@/server/entitlements";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Deletes the signed-in account and everything saved with it (locations, alert subscriptions). The person types
 * DELETE to confirm; the id comes only from the verified session.
 */
export const DELETE = handler(async (req: NextRequest) => {
  const user = await requireUser(req, true, "Sign in to delete your account");
  if (user instanceof Response) return user;
  const parsed = z.object({ confirm: z.literal("DELETE") }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Type DELETE to confirm." }, { status: 400 });
  const db = sql();
  await db`delete from office where user_id = ${user.id}`;
  await db`delete from push_subscription where user_id = ${user.id}`;
  await db`delete from user_profile where user_id = ${user.id}`;
  await db`delete from activity where user_id = ${user.id}`;
  const [r] = await db<{ ok: boolean }[]>`select wnp.delete_account(${user.id}::uuid) as ok`;
  await (await supabase()).auth.signOut({ scope: "local" }).catch(() => undefined);
  await logActivity({ email: user.email }, "account_deleted");
  return json({ deleted: r?.ok === true });
});
