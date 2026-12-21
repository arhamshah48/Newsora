import type { NextRequest } from "next/server";
import { z } from "zod";
import { BadRequest, handler, idParam, isAdmin, json } from "@/server/http";
import { NotFoundError } from "@/server/queries";
import { sql } from "@/server/db";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SourcePatch = z.object({
  active: z.boolean().optional(),
  credibilityWeight: z.number().min(0).max(1).optional(),
  priority: z.enum(["HIGH", "NORMAL"]).optional(),
});

export const PATCH = handler(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  if (!isAdmin(req)) return json({ error: "Forbidden" }, { status: 403 });
  const id = idParam((await ctx.params).id);
  const parsed = SourcePatch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid patch");
  const p = parsed.data;
  const reset = p.active === true;
  const rows = await sql()`
    update news_source set
      active = coalesce(${p.active ?? null}::boolean, active),
      credibility_weight = coalesce(${p.credibilityWeight ?? null}::float8, credibility_weight),
      priority = coalesce(${p.priority ?? null}, priority),
      backoff_until = case when ${reset} then null else backoff_until end,
      consecutive_failures = case when ${reset} then 0 else consecutive_failures end
    where id = ${id} returning id, name, active, credibility_weight, priority`;
  if (!rows.length) throw new NotFoundError("Unknown source");
  // A source's weight is part of its stories' scores: have the next pass work those out again.
  if (p.credibilityWeight != null) await sql()`
    update story_cluster set score_base = null
    where last_updated_at > now() - interval '72 hours' and id in (select story_cluster_id from article where source_id = ${id})`;
  return json(rows[0]);
});
