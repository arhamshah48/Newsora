import { z } from "zod";
import type { Sql } from "postgres";
import { isValidIso } from "./geo";

/** Preferred countries per account. News, the briefing and the map lean to these; an empty list means not chosen yet. */

export const MAX_COUNTRIES = 12;

export const CountriesInput = z.object({
  countries: z.array(z.string().regex(/^[A-Za-z]{2}$/)).max(MAX_COUNTRIES)
    .transform((l) => [...new Set(l.map((c) => c.toUpperCase()))])
    .refine((l) => l.every(isValidIso), "Unknown country"),
});

export async function profileCountries(db: Sql, userId: string): Promise<string[] | null> {
  const rows = await db<{ countries: string[] }[]>`select countries from user_profile where user_id = ${userId}`;
  return rows.length ? rows[0].countries : null;
}

export async function saveCountries(db: Sql, userId: string, countries: string[]): Promise<string[]> {
  const rows = await db<{ countries: string[] }[]>`
    insert into user_profile (user_id, countries) values (${userId}, ${countries}::text[])
    on conflict (user_id) do update set countries = excluded.countries, updated_at = now()
    returning countries`;
  return rows[0].countries;
}

export interface CoverageRow { iso2: string; sources: number; rated: number; top: string[] }

/** Countries with their own national sources, and the best-rated of them (by audience reach and trust). */
export async function coverage(db: Sql): Promise<CoverageRow[]> {
  const rows = await db<{ iso2: string; sources: number; rated: number; top: string[] }[]>`
    with brands as (
      select country, name, max(standing) as standing
      from news_source where active and source_type = 'RSS' and country is not null group by country, name
    )
    select country as iso2, count(*)::int as sources, count(standing)::int as rated,
           (array_agg(name order by standing desc nulls last))[1:3] as top
    from brands group by country order by count(standing) desc, count(*) desc`;
  return rows.map((r) => ({ iso2: r.iso2, sources: r.sources, rated: r.rated, top: r.top ?? [] }));
}
