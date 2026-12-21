import { z } from "zod";
import { sql } from "./db";
import { plainText } from "./text";
import type { Office } from "@/lib/alerts";

/** Locations ("offices" in code) saved by each signed-in account. Ids go to the client as "s<number>". */

export const OfficeInput = z.object({
  name: z.string().trim().min(1).max(80),
  address: z.string().trim().max(200).nullish(),
  city: z.string().trim().max(80).nullish(),
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
  radiusKm: z.number().finite().min(0.1).max(500),
});
export const OfficePatch = OfficeInput.partial();
export const MAX_OFFICES = 50;

interface Row { id: number; name: string; address: string | null; city: string | null; latitude: number; longitude: number; radius_km: number }
const toOffice = (r: Row): Office => ({ id: `s${r.id}`, name: r.name, address: r.address, city: r.city, lat: r.latitude, lon: r.longitude, radiusKm: r.radius_km });
const clean = (s: string | null | undefined, n: number) => (s == null ? null : plainText(s, n));

export const parseOfficeId = (id: string): number | null => (/^s\d{1,15}$/.test(id) ? Number(id.slice(1)) : null);

export async function listOffices(userId: string): Promise<Office[]> {
  return (await sql()<Row[]>`
    select id, name, address, city, latitude, longitude, radius_km from office where user_id = ${userId} order by id`).map(toOffice);
}

/** Every account's locations, for push alerts: user id -> locations. */
export async function officesByUser(): Promise<Map<string, Office[]>> {
  const rows = await sql()<(Row & { user_id: string })[]>`
    select id, name, address, city, latitude, longitude, radius_km, user_id from office where user_id is not null order by id`;
  const out = new Map<string, Office[]>();
  for (const r of rows) out.set(r.user_id, [...(out.get(r.user_id) ?? []), toOffice(r)]);
  return out;
}

export async function createOffices(userId: string, items: z.infer<typeof OfficeInput>[]): Promise<Office[] | null> {
  const db = sql();
  return db.begin(async (tx) => {
    // One account's inserts run one at a time, so two tabs can't push the count past the limit.
    await tx`select pg_advisory_xact_lock(hashtextextended(${`office:${userId}`}, 0))`;
    const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from office where user_id = ${userId}`;
    if (n + items.length > MAX_OFFICES) return null;
    if (!items.length) return [];
    // One multi-row insert; rows come back in insert order because ids are taken from the sequence in order.
    const rows = await tx<Row[]>`
      insert into office ${tx(items.map((o) => ({
        user_id: userId, name: clean(o.name, 80) ?? "Location", address: clean(o.address, 200), city: clean(o.city, 80),
        latitude: o.lat, longitude: o.lon, radius_km: o.radiusKm,
      })), "user_id", "name", "address", "city", "latitude", "longitude", "radius_km")}
      returning id, name, address, city, latitude, longitude, radius_km`;
    return rows.sort((x, y) => Number(x.id) - Number(y.id)).map(toOffice);
  }) as Promise<Office[] | null>;
}

export async function updateOffice(userId: string, id: number, p: z.infer<typeof OfficePatch>): Promise<Office | null> {
  const [row] = await sql()<Row[]>`
    update office set
      name = coalesce(${p.name === undefined ? null : clean(p.name, 80)}, name),
      address = case when ${p.address !== undefined} then ${clean(p.address ?? null, 200)} else address end,
      city = case when ${p.city !== undefined} then ${clean(p.city ?? null, 80)} else city end,
      latitude = coalesce(${p.lat ?? null}, latitude),
      longitude = coalesce(${p.lon ?? null}, longitude),
      radius_km = coalesce(${p.radiusKm ?? null}, radius_km),
      updated_at = now()
    where id = ${id} and user_id = ${userId}
    returning id, name, address, city, latitude, longitude, radius_km`;
  return row ? toOffice(row) : null;
}

export async function deleteOffice(userId: string, id: number): Promise<boolean> {
  const r = await sql()`delete from office where id = ${id} and user_id = ${userId}`;
  return r.count > 0;
}
