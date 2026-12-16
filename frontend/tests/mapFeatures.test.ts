import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFeatures } from "../src/components/map/buildFeatures.ts";
import type { MapEvent } from "../src/lib/types.ts";

const ev = (o: Partial<MapEvent>): MapEvent => ({
  id: 1, title: "t", type: "MAJOR", country: "FR", lat: 46, lon: 2, precision: "COUNTRY", verified: false,
  severity: null, time: null, storyId: 1, sourceUrl: null, ...o,
});

test("exact hazards keep their official coordinates", () => {
  const fc = buildFeatures([ev({ type: "DISASTER", precision: "EXACT", verified: true, lat: 35.1, lon: 139.2 })]);
  assert.deepEqual(fc.features[0].geometry.coordinates, [139.2, 35.1]);
  assert.equal(fc.features[0].properties.precision, "EXACT");
});

test("country-level markers are aggregated per country and type", () => {
  const fc = buildFeatures([ev({ id: 1 }), ev({ id: 2 }), ev({ id: 3, type: "CYBER" })]);
  assert.equal(fc.features.length, 2);
  const major = fc.features.find((f) => f.properties.type === "MAJOR")!;
  assert.equal(major.properties.count, 2);
  assert.equal(major.properties.precision, "COUNTRY");
});
