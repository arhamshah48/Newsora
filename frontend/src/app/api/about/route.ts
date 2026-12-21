import { handler, json } from "@/server/http";
import { cached } from "@/server/cache";
import { sql } from "@/server/db";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Totals for the public About page. Counts only: no headlines, incidents or source details. */
export const GET = handler(async () => {
  const r = await cached("about:counts", 60_000, async () => {
    const db = sql();
    const [row] = await db<{ incidents: number; healthy: number; total: number; articles: number; countries: number; rated: number }[]>`
      select (select count(*)::int from incident where active) as incidents,
             (select count(*)::int from news_source where active and consecutive_failures = 0 and last_success_at is not null) as healthy,
             (select count(*)::int from news_source where active) as total,
             (select count(*)::int from article where not archived) as articles,
             (select count(distinct country)::int from news_source where active and standing is not null) as countries,
             (select count(distinct name)::int from news_source where active and standing is not null) as rated`;
    return row;
  });
  return json(r, { cache: "public" });
});
