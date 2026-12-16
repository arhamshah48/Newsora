import { test } from "node:test";
import assert from "node:assert/strict";
import { flag, plural, safeHref, hostOf, timeAgo } from "../src/lib/format.ts";

test("safeHref allows only http(s)", () => {
  assert.equal(safeHref("https://example.com/a?b=1"), "https://example.com/a?b=1");
  assert.equal(safeHref("http://example.com/"), "http://example.com/");
  assert.equal(safeHref("javascript:alert(1)"), null);
  assert.equal(safeHref("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(safeHref("//evil.example"), null);
  assert.equal(safeHref(null), null);
});

test("timeAgo uses the real timestamp", () => {
  const now = Date.parse("2026-01-01T12:00:00Z");
  assert.equal(timeAgo("2026-01-01T11:59:50Z", now), "just now");
  assert.equal(timeAgo("2026-01-01T11:50:00Z", now), "10 min ago");
  assert.equal(timeAgo("2026-01-01T09:00:00Z", now), "3 hrs ago");
  assert.equal(timeAgo("2025-12-30T12:00:00Z", now), "2 days ago");
  assert.equal(timeAgo("not a date", now), "");
});

test("flag, plural and hostOf", () => {
  assert.equal(flag("ca"), "🇨🇦");
  assert.equal(flag("C1"), "");
  assert.equal(plural(1, "story", "stories"), "1 story");
  assert.equal(plural(3, "source"), "3 sources");
  assert.equal(hostOf("https://www.bbc.co.uk/news/x"), "bbc.co.uk");
  assert.equal(hostOf("nope"), null);
});
