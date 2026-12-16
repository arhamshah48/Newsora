import { BadRequest, handler, isoParam, json } from "@/server/http";
import { country } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (_req, ctx: { params: Promise<{ iso: string }> }) => {
  const iso = isoParam((await ctx.params).iso);
  if (!iso) throw new BadRequest("Invalid country");
  return json(await country(iso), { cache: "public" });
});
