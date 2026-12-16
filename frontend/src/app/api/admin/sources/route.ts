import type { NextRequest } from "next/server";
import { z } from "zod";
import { BadRequest, handler, isAdmin, json } from "@/server/http";
import { sql } from "@/server/db";
import { safeHttpUrl } from "@/server/text";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SourceRequest = z.object({
  name: z.string().trim().min(1).max(120),
  website: z.string().trim().min(1).max(500),
  feedUrl: z.string().trim().min(1).max(1000),
  sourceType: z.enum(["RSS", "GDELT", "NEWSAPI", "USGS", "GDACS"]),
  country: z.string().regex(/^[A-Z]{2}$/).nullish(),
  credibilityWeight: z.number().min(0).max(1),
  priority: z.enum(["HIGH", "NORMAL"]).nullish(),
  categoryHint: z.string().regex(/^[a-z-]{2,40}$/).nullish(),
  countryHint: z.string().regex(/^[A-Z]{2}$/).nullish(),
  regionHint: z.string().regex(/^[a-z-]{2,40}$/).nullish(),
});

const forbidden = () => json({ error: "Forbidden" }, { status: 403 });

export const GET = handler(async (req: NextRequest) => {
  if (!isAdmin(req)) return forbidden();
  return json(await sql()`select id, name, website, feed_url, source_type, country, credibility_weight, active, priority,
    category_hint, country_hint, region_hint, last_attempt_at, last_success_at, last_error, consecutive_failures,
    backoff_until, last_item_count from news_source order by id`);
});

export const POST = handler(async (req: NextRequest) => {
  if (!isAdmin(req)) return forbidden();
  const parsed = SourceRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Invalid source");
  const r = parsed.data;
  if (!safeHttpUrl(r.feedUrl)?.startsWith("https://") || !safeHttpUrl(r.website)) throw new BadRequest("URLs must be valid; feedUrl must be https");
  const [row] = await sql()`
    insert into news_source (name, website, feed_url, source_type, country, credibility_weight, priority, category_hint, country_hint, region_hint)
    values (${r.name}, ${r.website}, ${r.feedUrl}, ${r.sourceType}, ${r.country ?? null}, ${r.credibilityWeight},
            ${r.priority ?? "NORMAL"}, ${r.categoryHint ?? null}, ${r.countryHint ?? null}, ${r.regionHint ?? null})
    on conflict (feed_url) do nothing returning id`;
  if (!row) throw new BadRequest("A source with this feed URL already exists");
  return json(row, { status: 201 });
});
