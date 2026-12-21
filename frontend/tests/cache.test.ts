import { test } from "node:test";
import assert from "node:assert/strict";
import { cached, invalidate } from "../src/server/cache.ts";

test("cached loads once within the TTL and shares the in-flight load", async () => {
  let calls = 0;
  const load = async () => { calls++; return calls; };
  const [a, b] = await Promise.all([cached("t:a", 1000, load), cached("t:a", 1000, load)]);
  assert.equal(a, 1); assert.equal(b, 1); assert.equal(calls, 1);
  assert.equal(await cached("t:a", 1000, load), 1);
  invalidate("t:");
  assert.equal(await cached("t:a", 1000, load), 2);
});

test("a failed load is not cached", async () => {
  let calls = 0;
  await assert.rejects(cached("t:b", 1000, async () => { calls++; throw new Error("down"); }));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(await cached("t:b", 1000, async () => { calls++; return "ok"; }), "ok");
  assert.equal(calls, 2);
});
