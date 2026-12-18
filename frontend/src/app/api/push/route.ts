import type { NextRequest } from "next/server";
import { z } from "zod";
import { BadRequest, handler, json } from "@/server/http";
import { sql } from "@/server/db";
import { PushSubscriptionInput, removeSubscription, saveSubscription, vapidKeys } from "@/server/push";
import { guard } from "../offices/guard";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Whether push alerts are available, and the public key browsers subscribe with. */
export const GET = handler(async (req: NextRequest) => {
  const denied = guard(req, false);
  if (denied) return denied;
  const k = vapidKeys();
  return json({ enabled: !!k, publicKey: k?.publicKey ?? null });
});

/** Save this browser's push subscription (signed-in account only). */
export const POST = handler(async (req: NextRequest) => {
  const denied = guard(req, true);
  if (denied) return denied;
  if (!vapidKeys()) return json({ error: "Push alerts are not configured on this server" }, { status: 503 });
  const parsed = PushSubscriptionInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid push subscription");
  await saveSubscription(sql(), parsed.data);
  return json({ ok: true }, { status: 201 });
});

/** Forget this browser's subscription. */
export const DELETE = handler(async (req: NextRequest) => {
  const denied = guard(req, true);
  if (denied) return denied;
  const parsed = z.object({ endpoint: z.string().url().max(1000) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid push subscription");
  await removeSubscription(sql(), parsed.data.endpoint);
  return json({ ok: true });
});
