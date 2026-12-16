import { handler, idParam, json } from "@/server/http";
import { story } from "@/server/queries";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handler(async (_req, ctx: { params: Promise<{ id: string }> }) =>
  json(await story(idParam((await ctx.params).id)), { cache: "public" }));
