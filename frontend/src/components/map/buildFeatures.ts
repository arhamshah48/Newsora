import type { MapEvent, MapEventType } from "@/lib/types";

const TYPE_ORDER: MapEventType[] = ["BREAKING", "MAJOR", "DISASTER", "WEATHER", "ECONOMIC", "CYBER"];

export interface MarkerProps {
  type: MapEventType;
  precision: "EXACT" | "COUNTRY";
  count: number;
  country: string | null;
  severity: string | null;
  items: string; // JSON: [{title, storyId, sourceUrl, time, verified}]
}

/**
 * Country-level news markers are aggregated per (country, type) and fanned out in a small ring
 * around the country's label point so different layers do not hide each other. Hazards from
 * official feeds keep their exact coordinates.
 */
export function buildFeatures(events: MapEvent[]): GeoJSON.FeatureCollection<GeoJSON.Point, MarkerProps> {
  const features: GeoJSON.Feature<GeoJSON.Point, MarkerProps>[] = [];
  const groups = new Map<string, MapEvent[]>();
  for (const e of events) {
    if (e.precision === "EXACT") {
      features.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [e.lon, e.lat] },
        properties: {
          type: e.type, precision: "EXACT", count: 1, country: e.country, severity: e.severity,
          items: JSON.stringify([{ title: e.title, storyId: e.storyId, sourceUrl: e.sourceUrl, time: e.time, verified: e.verified }]),
        },
      });
    } else {
      const k = `${e.country}|${e.type}`;
      const g = groups.get(k);
      if (g) g.push(e); else groups.set(k, [e]);
    }
  }
  for (const [, list] of groups) {
    const e = list[0];
    const idx = TYPE_ORDER.indexOf(e.type);
    const angle = (idx / TYPE_ORDER.length) * Math.PI * 2;
    const r = e.type === "BREAKING" ? 0 : 1.6;
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [e.lon + Math.cos(angle) * r, e.lat + Math.sin(angle) * r * 0.8] },
      properties: {
        type: e.type, precision: "COUNTRY", count: list.length, country: e.country, severity: e.severity,
        items: JSON.stringify(list.slice(0, 5).map((x) => ({ title: x.title, storyId: x.storyId, sourceUrl: x.sourceUrl, time: x.time, verified: x.verified }))),
      },
    });
  }
  return { type: "FeatureCollection", features };
}
