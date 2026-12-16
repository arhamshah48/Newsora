import { test } from "node:test";
import assert from "node:assert/strict";
import { distanceToLineKm, haversineKm, matchAlerts, pointInRing, type Office } from "../src/lib/alerts.ts";
import type { Incident } from "../src/lib/types.ts";

const inc = (o: Partial<Incident>): Incident => ({
  id: "i1", kind: "POLICE", subtype: null, title: "t", description: null, severity: 3, lat: 43.65, lon: -79.38,
  geometry: null, bbox: null, area: null, province: "ON", url: null, publisher: "x", startsAt: null, endsAt: null,
  updatedAt: null, firstSeen: "2026-01-01T00:00:00Z", active: true, ...o,
});
const office: Office = { id: "o1", name: "HQ", address: null, lat: 43.6532, lon: -79.3832, radiusKm: 2 };

test("haversine matches a known distance (Toronto to Ottawa ~352 km)", () => {
  const d = haversineKm(43.6532, -79.3832, 45.4215, -75.6972);
  assert.ok(d > 345 && d < 360, String(d));
});

test("point incidents match only within the office radius", () => {
  const near = inc({ id: "near", lat: 43.66, lon: -79.39 });   // ~1 km
  const far = inc({ id: "far", lat: 43.75, lon: -79.5 });      // ~14 km
  const alerts = matchAlerts([office], [near, far]);
  assert.deepEqual(alerts.map((a) => a.incident.id), ["near"]);
  assert.ok(alerts[0].distanceKm < 2);
});

test("severity filter drops minor incidents", () => {
  assert.equal(matchAlerts([office], [inc({ severity: 1 })], 2).length, 0);
});

test("weather areas match when the office is inside the polygon, regardless of radius", () => {
  const square = [[-80, 43], [-79, 43], [-79, 44], [-80, 44], [-80, 43]] as [number, number][];
  const w = inc({ id: "w", kind: "WEATHER", lat: 43.5, lon: -79.5, geometry: { type: "Polygon", coordinates: [square] }, bbox: [-80, 43, -79, 44] });
  assert.equal(matchAlerts([office], [w]).length, 1);
  assert.equal(matchAlerts([{ ...office, lat: 45, lon: -75 }], [w]).length, 0);
  assert.ok(pointInRing(-79.5, 43.5, square));
  assert.ok(!pointInRing(-78.5, 43.5, square));
});

test("road lines use distance to the nearest segment, not the midpoint", () => {
  // A long east-west line whose midpoint is far away but which passes 0.5 km south of the office.
  const line = [[-79.9, 43.6487], [-78.9, 43.6487]] as [number, number][];
  const d = distanceToLineKm(office.lat, office.lon, line);
  assert.ok(d > 0.4 && d < 0.6, String(d));
  const road = inc({ id: "r", kind: "ROAD", lat: 43.6487, lon: -79.4, geometry: { type: "LineString", coordinates: line } });
  assert.equal(matchAlerts([office], [road]).length, 1);
});

test("large disasters reach beyond a small city radius", () => {
  const quake = inc({ id: "q", kind: "DISASTER", severity: 3, lat: 44.5, lon: -79.38 }); // ~94 km
  assert.equal(matchAlerts([office], [quake]).length, 1);
});
