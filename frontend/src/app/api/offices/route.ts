import type { NextRequest } from "next/server";
import { BadRequest, handler, json } from "@/server/http";
import { createOffices, listOffices, MAX_OFFICES, OfficeInput } from "@/server/offices";
import { guard } from "./guard";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (req: NextRequest) => guard(req, false) ?? json(await listOffices()));

export const POST = handler(async (req: NextRequest) => {
  const denied = guard(req, true);
  if (denied) return denied;
  const parsed = OfficeInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid office");
  const created = await createOffices([parsed.data]);
  if (!created) throw new BadRequest(`You can save up to ${MAX_OFFICES} offices`);
  return json(created[0], { status: 201 });
});
