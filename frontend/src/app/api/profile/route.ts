import type { NextRequest } from "next/server";
import { BadRequest, handler, json } from "@/server/http";
import { sql } from "@/server/db";
import { requireUser } from "@/server/auth";
import { logActivity } from "@/server/entitlements";
import { byIso } from "@/server/geo";
import { CountriesInput, coverage, profileCountries, saveCountries } from "@/server/profile";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** The signed-in person's preferred countries (null until chosen) and which countries have rated national sources. */
export const GET = handler(async (req: NextRequest) => {
  const user = await requireUser(req, false);
  if (user instanceof Response) return user;
  const db = sql();
  const [countries, cov] = await Promise.all([profileCountries(db, user.id), coverage(db)]);
  // Where each chosen country sits, so the map can open over it.
  const places = (countries ?? []).map(byIso).filter((c) => c != null).map((c) => ({ iso2: c.iso2, lat: c.lat, lon: c.lon }));
  return json({ countries, coverage: cov, places });
});

export const PUT = handler(async (req: NextRequest) => {
  const user = await requireUser(req, true);
  if (user instanceof Response) return user;
  const parsed = CountriesInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new BadRequest("Choose up to 12 countries from the list");
  if (!parsed.data.countries.length) throw new BadRequest("Choose at least one country");
  const countries = await saveCountries(sql(), user.id, parsed.data.countries);
  const places = countries.map(byIso).filter((c) => c != null).map((c) => ({ iso2: c.iso2, lat: c.lat, lon: c.lon }));
  await logActivity(user, "countries_changed", countries.join(", "));
  return json({ countries, places });
});
