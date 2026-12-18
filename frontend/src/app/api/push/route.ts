import type { NextRequest } from "next/server";
import { z } from "zod";
import { BadRequest, handler, json } from "@/server/http";
import { sql } from "@/server/db";
import { PushSubscriptionInput, removeSubscription, saveSubscription, vapidKeys } from "@/server/push";
import { guard } from "../offices/guard";
import { logActivity } from "@/server/entitlements";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Whether push alerts are available, and the public key browsers subscribe with. */
export const GET = handler(async (req: NextRequest) => {
  const user = await guard(req, false);
  if (user instanceof Response) return user;
  const k = vapidKeys();
  return json({ enabled: !!k, publicKey: k?.publicKey ?? null });
});

/** Save this browser's push subscription (signed-in account only). */
export const POST = handler(async (req: NextRequest) => {
  const user = await guard(req, true);
  if (user instanceof Response) return user;
  if (!vapidKeys()) return json({ error: "Push alerts are not configured on this server" }, { status: 503 });
  const parsed = PushSubscriptionInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid push subscription");
  await saveSubscription(sql(), user.id, parsed.data);
  await logActivity(user, "alerts_on");
  return json({ ok: true }, { status: 201 });
});

/** Forget this browser's subscription. */
export const DELETE = handler(async (req: NextRequest) => {
  const user = await guard(req, true);
  if (user instanceof Response) return user;
  const parsed = z.object({ endpoint: z.string().url().max(1000) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid push subscription");
  await removeSubscription(sql(), user.id, parsed.data.endpoint);
  await logActivity(user, "alerts_off");
  return json({ ok: true });
});
