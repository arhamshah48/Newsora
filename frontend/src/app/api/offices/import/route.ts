import type { NextRequest } from "next/server";
import { z } from "zod";
import { BadRequest, handler, json } from "@/server/http";
import { createOffices, MAX_OFFICES, OfficeInput } from "@/server/offices";
import { guard } from "../guard";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Copies offices kept in this browser into the admin account in one step. */
export const POST = handler(async (req: NextRequest) => {
  const denied = guard(req, true);
  if (denied) return denied;
  const parsed = z.array(OfficeInput).min(1).max(MAX_OFFICES).safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid offices");
  const created = await createOffices(parsed.data);
  if (!created) throw new BadRequest(`You can save up to ${MAX_OFFICES} offices`);
  return json(created, { status: 201 });
});
