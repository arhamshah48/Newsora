import type { NextRequest } from "next/server";
import { BadRequest, handler, json } from "@/server/http";
import { createOffices, listOffices, MAX_OFFICES, OfficeInput } from "@/server/offices";
import { guard } from "./guard";
import { logActivity } from "@/server/entitlements";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (req: NextRequest) => {
  const user = await guard(req, false);
  if (user instanceof Response) return user;
  return json(await listOffices(user.id));
});

export const POST = handler(async (req: NextRequest) => {
  const user = await guard(req, true);
  if (user instanceof Response) return user;
  const parsed = OfficeInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid location");
  const created = await createOffices(user.id, [parsed.data]);
  if (!created) throw new BadRequest(`You can save up to ${MAX_OFFICES} locations`);
  await logActivity(user, "location_saved", created[0].name);
  return json(created[0], { status: 201 });
});
