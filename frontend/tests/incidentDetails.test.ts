import { test } from "node:test";
import assert from "node:assert/strict";
import { incidentDetails, formatSpan } from "../src/lib/incidentDetails.ts";
import type { Incident } from "../src/lib/types.ts";

const now = new Date("2026-12-23T15:00:00Z");
const base: Incident = { id: "1", kind: "POLICE", subtype: "PERSONAL INJURY COLLISION", title: "Personal Injury Collision",
  description: "Near Yonge St - Wellesley St E · Division 52 · Initial call information, not confirmed by police.",
  severity: 3, lat: 43.66, lon: -79.38, geometry: null, bbox: null, area: "Yonge St - Wellesley St E", province: "ON",
  url: null, publisher: "Toronto Police Service", startsAt: "2026-12-23T14:40:00Z", endsAt: null, updatedAt: null,
  firstSeen: "2026-12-23T14:41:00Z", active: true, country: "CA" };

test("police calls get a plain summary, meaning and facts", () => {
  const d = incidentDetails(base, now);
  assert.match(d.summary!, /near Yonge St and Wellesley St E about a personal injury collision at .* \(20 min ago\)\./);
  assert.match(d.meaning!, /someone may be hurt/);
  assert.deepEqual(d.facts.find((f) => f.label === "Police division")?.value, "52 Division");
  assert.match(d.note!, /haven't confirmed/);
});

test("road closures show time left", () => {
  const d = incidentDetails({ ...base, kind: "ROAD", subtype: "Road closed", title: "John St closed",
    description: "Watermain work.", startsAt: "2026-10-15T04:00:00Z", endsAt: "2027-04-01T23:00:00Z" }, now);
  assert.equal(d.facts.find((f) => f.label === "Time left")?.value, "about 3 months");
  assert.equal(d.body, "Watermain work.");
});

test("wildfires split size, cause and number out of the text", () => {
  const d = incidentDetails({ ...base, kind: "FIRE", subtype: "Under control", title: "Pear Lake",
    description: "Under control. 165,909 ha. Cause: lightning. Fire number C40983." }, now);
  assert.equal(d.facts.find((f) => f.label === "Size")?.value, "165,909 hectares (about 1,659 km²)");
  assert.equal(d.facts.find((f) => f.label === "Cause")?.value, "Lightning");
  assert.equal(d.facts.find((f) => f.label === "Fire number")?.value, "C40983");
  assert.equal(d.body, null);
});

test("spans read naturally", () => {
  assert.equal(formatSpan(90 * 60_000), "1 h 30 min");
  assert.equal(formatSpan(3 * 86_400_000), "3 days");
});
