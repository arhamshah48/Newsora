import type { NextRequest } from "next/server";
import { BadRequest, handler, json } from "@/server/http";
import { NotFoundError } from "@/server/queries";
import { deleteOffice, OfficePatch, parseOfficeId, updateOffice } from "@/server/offices";
import { guard } from "../guard";
import { logActivity } from "@/server/entitlements";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

const idOf = async (ctx: Ctx) => {
  const id = parseOfficeId((await ctx.params).id);
  if (id == null) throw new NotFoundError("Location not found");
  return id;
};

export const PATCH = handler(async (req: NextRequest, ctx: Ctx) => {
  const user = await guard(req, true);
  if (user instanceof Response) return user;
  const id = await idOf(ctx);
  const parsed = OfficePatch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid location");
  const office = await updateOffice(user.id, id, parsed.data);
  if (!office) throw new NotFoundError("Location not found");
  await logActivity(user, "location_changed", office.name);
  return json(office);
});

export const DELETE = handler(async (req: NextRequest, ctx: Ctx) => {
  const user = await guard(req, true);
  if (user instanceof Response) return user;
  if (!(await deleteOffice(user.id, await idOf(ctx)))) throw new NotFoundError("Location not found");
  await logActivity(user, "location_removed");
  return json({ ok: true });
});
