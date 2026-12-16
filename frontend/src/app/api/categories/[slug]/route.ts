import { BadRequest, handler, json, slugParam } from "@/server/http";
import { category } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (_req, ctx: { params: Promise<{ slug: string }> }) => {
  const slug = slugParam((await ctx.params).slug);
  if (!slug) throw new BadRequest("Invalid slug");
  return json(await category(slug), { cache: "public" });
});
