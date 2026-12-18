import { test } from "node:test";
import assert from "node:assert/strict";
import { distanceToLineKm, haversineKm, matchAlerts, officeItems, pointInRing, type Office } from "../src/lib/alerts.ts";
import { utilitiesAt } from "../src/lib/utilities.ts";
import type { Incident } from "../src/lib/types.ts";

const inc = (o: Partial<Incident>): Incident => ({
  id: "i1", kind: "POLICE", subtype: null, title: "t", description: null, severity: 3, lat: 43.65, lon: -79.38,
  geometry: null, bbox: null, area: null, province: "ON", url: null, publisher: "x", startsAt: null, endsAt: null,
  updatedAt: null, firstSeen: "2026-01-01T00:00:00Z", active: true, country: "CA", ...o,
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

test("officeItems lists incidents within the range, marks the ones inside the alert radius, and skips weather areas the office is outside", () => {
  const near = inc({ id: "near", lat: 43.6532, lon: -79.37 });            // ~1 km
  const mid = inc({ id: "mid", lat: 43.75, lon: -79.3832 });              // ~10.7 km
  const far = inc({ id: "far", lat: 44.2, lon: -79.3832 });               // ~61 km
  const cleared = inc({ id: "cleared", lat: 43.6532, lon: -79.38, active: false });
  const outsideArea = inc({ id: "wx", kind: "WEATHER", lat: 43.66, lon: -79.39,
    geometry: { type: "Polygon", coordinates: [[[-80, 44], [-79.5, 44], [-79.5, 44.5], [-80, 44.5], [-80, 44]]] } });
  const items = officeItems(office, [near, mid, far, cleared, outsideArea], 25);
  assert.deepEqual(items.map((x) => x.incident.id).sort(), ["mid", "near"]);
  assert.equal(items.find((x) => x.incident.id === "near")!.alert, true);
  assert.equal(items.find((x) => x.incident.id === "mid")!.alert, false);
  assert.ok(Math.abs(items.find((x) => x.incident.id === "mid")!.km - 10.7) < 0.3);
  assert.deepEqual(officeItems(office, [far], 100).map((x) => x.incident.id), ["far"]);
});

test("utilitiesAt names the outage map for each office area", () => {
  assert.deepEqual(utilitiesAt(43.6532, -79.3832).map((u) => u.name), ["Toronto Hydro"]);
  assert.deepEqual(utilitiesAt(43.6939, -79.6197).map((u) => u.name), ["Alectra Utilities"]);
  assert.deepEqual(utilitiesAt(43.4027, -80.3236).map((u) => u.name), ["Energy+"]);
  assert.deepEqual(utilitiesAt(45.5547, -73.7486).map((u) => u.name), ["Hydro-Québec"]);
  assert.deepEqual(utilitiesAt(46.49, -80.99).map((u) => u.name), ["Hydro One"]);
  assert.deepEqual(utilitiesAt(49.28, -123.12), []);
});
