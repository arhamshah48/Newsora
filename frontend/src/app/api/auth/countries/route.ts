import { handler, json } from "@/server/http";
import { countries } from "@/server/queries";
import { cached } from "@/server/cache";
import { sql } from "@/server/db";
import { coverage } from "@/server/profile";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * The country list for the Join form, which people see before they have an account: every country, and which
 * ones have rated national sources (listed first). Nothing here is personal.
 */
export const GET = handler(async () => {
  const rated = await cached("signup:rated", 60 * 60_000, async () =>
    (await coverage(sql())).filter((c) => c.rated > 0).map((c) => c.iso2));
  return json({ countries: countries(), rated }, { cache: "static" });
});
