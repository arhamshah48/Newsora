import type { NextRequest } from "next/server";
import { BadRequest, handler, json } from "@/server/http";
import { NotFoundError } from "@/server/queries";
import { deleteOffice, OfficePatch, parseOfficeId, updateOffice } from "@/server/offices";
import { guard } from "../guard";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

const idOf = async (ctx: Ctx) => {
  const id = parseOfficeId((await ctx.params).id);
  if (id == null) throw new NotFoundError("Office not found");
  return id;
};

export const PATCH = handler(async (req: NextRequest, ctx: Ctx) => {
  const denied = guard(req, true);
  if (denied) return denied;
  const id = await idOf(ctx);
  const parsed = OfficePatch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid office");
  const office = await updateOffice(id, parsed.data);
  if (!office) throw new NotFoundError("Office not found");
  return json(office);
});

export const DELETE = handler(async (req: NextRequest, ctx: Ctx) => {
  const denied = guard(req, true);
  if (denied) return denied;
  if (!(await deleteOffice(await idOf(ctx)))) throw new NotFoundError("Office not found");
  return json({ ok: true });
});
