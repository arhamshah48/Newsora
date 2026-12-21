import { test } from "node:test";
import assert from "node:assert/strict";
import { featureFor, FEATURE_KEYS, parentOf } from "../src/lib/features.ts";
import { parseSite, bannerLive, hexToTriplet, DEFAULT_SITE } from "../src/lib/siteConfig.ts";

// Same rule as the server's resolveFeatures (which imports the database), checked on plain values.
function resolve(site: Record<string, boolean>, group: Record<string, boolean>, mine: Record<string, boolean>) {
  const own = Object.fromEntries(FEATURE_KEYS.map((k) => [k, mine[k] ?? group[k] ?? site[k] ?? true]));
  const out: Record<string, boolean> = {};
  for (const k of FEATURE_KEYS) { const p = parentOf(k); out[k] = own[k] && (!p || own[p]); }
  return out;
}

test("pages map to their switches", () => {
  assert.equal(featureFor("/"), "map");
  assert.equal(featureFor("/category/ai"), "cat_ai");
  assert.equal(featureFor("/region/asia-pacific"), "region_asia_pacific");
  assert.equal(featureFor("/category/unknown"), "news");
  assert.equal(featureFor("/api/stories/top"), "top");
  assert.equal(featureFor("/settings"), null);
});

test("person beats group beats site; children follow parents", () => {
  const r = resolve({ briefing: false, news: true }, { briefing: true, news: false }, { news: true });
  assert.equal(r.briefing, true);
  assert.equal(r.news, true);
  const off = resolve({ news: false }, {}, {});
  assert.equal(off.cat_ai, false);
  assert.equal(off.breaking, false);
  assert.equal(resolve({ map: false }, {}, { layer_fire: true }).layer_fire, false);
});

test("site settings are validated", () => {
  assert.deepEqual(parseSite({ look: { theme: "nope" }, banner: 5 }), DEFAULT_SITE);
  const s = parseSite({ banner: { ...DEFAULT_SITE.banner, active: true, text: "Hi", linkHref: "javascript:alert(1)" } });
  assert.deepEqual(s.banner, DEFAULT_SITE.banner);
  assert.equal(bannerLive({ ...DEFAULT_SITE.banner, active: true, text: "x", endsAt: "2000-01-01T00:00:00Z" }), false);
  assert.equal(hexToTriplet("#E65127"), "230 81 39");
});

test("welcome email escapes the address and has a plain-text part", async () => {
  const { welcomeEmail } = await import("../src/lib/welcomeEmail.ts");
  const m = welcomeEmail({ name: "Newsora", url: "https://newsora-app.vercel.app/", email: "a<b>@x.test" });
  assert.equal(m.subject, "Welcome to Newsora");
  assert.ok(m.html.includes("a&lt;b&gt;@x.test") && !m.html.includes("a<b>"));
  assert.ok(m.html.includes('href="https://newsora-app.vercel.app/"'));
  assert.ok(m.text.includes("https://newsora-app.vercel.app/"));
});
