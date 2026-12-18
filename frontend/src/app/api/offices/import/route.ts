import type { NextRequest } from "next/server";
import { z } from "zod";
import { BadRequest, handler, json } from "@/server/http";
import { createOffices, MAX_OFFICES, OfficeInput } from "@/server/offices";
import { guard } from "../guard";
import { logActivity } from "@/server/entitlements";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Copies locations kept in this browser into the signed-in account in one step. */
export const POST = handler(async (req: NextRequest) => {
  const user = await guard(req, true);
  if (user instanceof Response) return user;
  const parsed = z.array(OfficeInput).min(1).max(MAX_OFFICES).safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid locations");
  const created = await createOffices(user.id, parsed.data);
  if (!created) throw new BadRequest(`You can save up to ${MAX_OFFICES} locations`);
  await logActivity(user, "locations_imported", `${created.length} saved locations`);
  return json(created, { status: 201 });
});
