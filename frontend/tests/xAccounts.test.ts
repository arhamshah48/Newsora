import { test } from "node:test";
import assert from "node:assert/strict";
import { incidentSearchTerms, xIncidentUrl } from "../src/lib/xAccounts.ts";

test("street names come from Toronto Police intersections", () => {
  assert.deepEqual(incidentSearchTerms("Jane St - Wilson Ave", "Personal Injury Collision"), ["Jane", "Wilson"]);
  assert.deepEqual(incidentSearchTerms("Lawrence Ave W - Keele St"), ["Lawrence", "Keele"]);
  assert.deepEqual(incidentSearchTerms("Centennial Rd - Pepper Tree Dr"), ["Centennial", "Pepper Tree"]);
  assert.deepEqual(incidentSearchTerms("Lane restrictions on Kipling S Gardiner C E Ramp"), []);
});

test("road closures and highways", () => {
  assert.deepEqual(incidentSearchTerms("Cambridge", "Cooper St closed between Hammet St and Ellis Rd"), ["Cooper", "Hammet"]);
  assert.deepEqual(incidentSearchTerms("Lancaster St W(29) closed between Arnold St and Guelph St"), ["Lancaster", "Arnold"]);
  assert.deepEqual(incidentSearchTerms("Collision on Hwy 401 eastbound at Keele St"), ["401", "Keele"]);
  assert.deepEqual(incidentSearchTerms("QEW Niagara-bound"), ["QEW"]);
  assert.deepEqual(incidentSearchTerms("Hazard", "Cariboo District"), []);
});

test("search URL is encoded, newest first, and falls back to the account", () => {
  const u = new URL(xIncidentUrl("TPSOperations", ["Jane", "Wilson"], "2026-12-17T15:00:00Z"));
  assert.equal(u.origin + u.pathname, "https://x.com/search");
  assert.equal(u.searchParams.get("q"), "from:TPSOperations Jane Wilson since:2026-12-16");
  assert.equal(u.searchParams.get("f"), "live");
  assert.equal(xIncidentUrl("TPSOperations", []), "https://x.com/TPSOperations");
  assert.equal(new URL(xIncidentUrl("TPSOperations", ["Centennial", "Pepper Tree"])).searchParams.get("q"), 'from:TPSOperations Centennial "Pepper Tree"');
});
