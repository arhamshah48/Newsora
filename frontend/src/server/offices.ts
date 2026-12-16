import { z } from "zod";
import { sql } from "./db";
import { plainText } from "./text";
import type { Office } from "@/lib/alerts";

/** Offices saved by the signed-in administrator. Ids go to the client as "s<number>". */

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

export async function listOffices(): Promise<Office[]> {
  return (await sql()<Row[]>`select id, name, address, city, latitude, longitude, radius_km from office order by id`).map(toOffice);
}

export async function createOffices(items: z.infer<typeof OfficeInput>[]): Promise<Office[] | null> {
  const db = sql();
  return db.begin(async (tx) => {
    await tx`lock table office in share row exclusive mode`;
    const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from office`;
    if (n + items.length > MAX_OFFICES) return null;
    const out: Office[] = [];
    for (const o of items) {
      const [row] = await tx<Row[]>`
        insert into office (name, address, city, latitude, longitude, radius_km)
        values (${clean(o.name, 80) ?? "Office"}, ${clean(o.address, 200)}, ${clean(o.city, 80)}, ${o.lat}, ${o.lon}, ${o.radiusKm})
        returning id, name, address, city, latitude, longitude, radius_km`;
      out.push(toOffice(row));
    }
    return out;
  }) as Promise<Office[] | null>;
}

export async function updateOffice(id: number, p: z.infer<typeof OfficePatch>): Promise<Office | null> {
  const [row] = await sql()<Row[]>`
    update office set
      name = coalesce(${p.name === undefined ? null : clean(p.name, 80)}, name),
      address = case when ${p.address !== undefined} then ${clean(p.address ?? null, 200)} else address end,
      city = case when ${p.city !== undefined} then ${clean(p.city ?? null, 80)} else city end,
      latitude = coalesce(${p.lat ?? null}, latitude),
      longitude = coalesce(${p.lon ?? null}, longitude),
      radius_km = coalesce(${p.radiusKm ?? null}, radius_km),
      updated_at = now()
    where id = ${id}
    returning id, name, address, city, latitude, longitude, radius_km`;
  return row ? toOffice(row) : null;
}

export async function deleteOffice(id: number): Promise<boolean> {
  const r = await sql()`delete from office where id = ${id}`;
  return r.count > 0;
}
