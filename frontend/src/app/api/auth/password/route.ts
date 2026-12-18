import type { NextRequest } from "next/server";
import { z } from "zod";
import { handler, json } from "@/server/http";
import { requireUser, supabase } from "@/server/auth";
import { authMessage, Password } from "@/server/authFlows";
import { logActivity } from "@/server/entitlements";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Sets a new password for the signed-in account (also the last step of a reset). */
export const POST = handler(async (req: NextRequest) => {
  const user = await requireUser(req, true, "Your reset link has expired. Ask for a new one.");
  if (user instanceof Response) return user;
  const parsed = z.object({ password: Password }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Invalid password" }, { status: 400 });
  const { error } = await (await supabase()).auth.updateUser({ password: parsed.data.password });
  if (error) {
    const m = authMessage(error);
    return json({ error: m.error }, { status: m.status });
  }
  await logActivity(user, "password_changed");
  return json({ ok: true });
});
