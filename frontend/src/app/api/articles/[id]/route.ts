import { handler, idParam, json } from "@/server/http";
import { article } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (_req, ctx: { params: Promise<{ id: string }> }) =>
  json(await article(idParam((await ctx.params).id)), { cache: "public" }));
