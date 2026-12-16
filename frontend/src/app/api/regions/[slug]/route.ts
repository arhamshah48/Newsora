import { BadRequest, handler, json, slugParam } from "@/server/http";
import { region } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (_req, ctx: { params: Promise<{ slug: string }> }) => {
  const slug = slugParam((await ctx.params).slug);
  if (!slug) throw new BadRequest("Invalid region");
  return json(await region(slug), { cache: "public" });
});
