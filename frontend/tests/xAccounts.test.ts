import { test } from "node:test";
import assert from "node:assert/strict";
import { xAccountsAt, xUrl } from "../src/lib/xAccounts.ts";

test("Toronto incidents link to Toronto Police Operations", () => {
  assert.deepEqual(xAccountsAt(43.65, -79.38, { kind: "POLICE" }).map((a) => a.handle), ["TPSOperations"]);
  assert.equal(xUrl("TPSOperations"), "https://x.com/TPSOperations");
});

test("highway accounts only for highway incidents", () => {
  assert.ok(xAccountsAt(43.7, -79.5, { kind: "ROAD", title: "Hwy 401 eastbound" }).some((a) => a.handle === "OPP_HSD"));
  assert.ok(!xAccountsAt(43.7, -79.5, { kind: "ROAD", title: "Jane St closed" }).some((a) => a.handle === "OPP_HSD"));
  assert.ok(!xAccountsAt(43.65, -79.38, { kind: "ROAD", title: "King St closed" }).some((a) => a.handle === "TPSOperations"));
});
