import { test } from "node:test";
import assert from "node:assert/strict";
import { briefingHtml, briefingText, defaultDisruptions, shortAddress, weatherLines, type BriefingDraft } from "../src/lib/briefingEmail.ts";

const draft = (o: Partial<BriefingDraft> = {}): BriefingDraft => ({
  greeting: "Greetings all,", intro: "Please see today's weather.", signoff: "",
  rows: [{ officeId: "s1", name: "Mississauga", addressLine: "3350 American Dr.", weather: "0°C, Cloudy\nNW 17 km/h",
    news: [{ text: "Fatal pedestrian collision.", publisher: "Peel Police", url: "https://example.com/a?x=1&y=2" }], disruptions: "Possible flurries." }],
  national: [{ text: "Porter Airlines: Pilots issue strike notice.", publisher: "CBC", url: "https://www.cbc.ca/news" }],
  references: [{ label: "Canadian Weather - Environment Canada", url: "https://weather.gc.ca/canada_e.html" }],
  ...o,
});

test("email HTML contains the table, links and escaped ampersands", () => {
  const h = briefingHtml(draft());
  assert.match(h, /<th[^>]*>Office Location<\/th>/);
  assert.match(h, /0°C, Cloudy<br>NW 17 km\/h/);
  assert.match(h, /Fatal pedestrian collision\. <a href="https:\/\/example\.com\/a\?x=1&amp;y=2"[^>]*>Peel Police<\/a>/);
  assert.match(h, /National News/);
  assert.match(h, /Canadian Weather - Environment Canada<\/a>/);
});

test("feed text cannot inject markup and unsafe links are dropped", () => {
  const h = briefingHtml(draft({
    rows: [{ officeId: "x", name: "<img src=x onerror=alert(1)>", addressLine: "", weather: "", disruptions: "",
      news: [{ text: "<script>alert(1)</script>", publisher: "Evil", url: "javascript:alert(1)" }] }],
    national: [], references: [{ label: "bad", url: "javascript:alert(1)" }],
  }));
  assert.doesNotMatch(h, /<script|<img|javascript:/i);
  assert.match(h, /&lt;script&gt;/);
  assert.match(h, /\(Evil\)/);
});

test("plain text version lists offices and national news", () => {
  const t = briefingText(draft());
  assert.match(t, /Mississauga – 3350 American Dr\./);
  assert.match(t, /Weather: 0°C, Cloudy, NW 17 km\/h/);
  assert.match(t, /- Porter Airlines: Pilots issue strike notice\. CBC: https:\/\/www\.cbc\.ca\/news/);
});

test("weather lines and default disruptions", () => {
  const w = { temperatureC: -0.4, condition: "Cloudy", windDir: "NW", windKmh: 17, gustKmh: null, forecastSummary: "Chance of flurries", warnings: [] };
  assert.equal(weatherLines(w), "0°C, Cloudy\nNW 17 km/h");
  assert.equal(defaultDisruptions(w, [{ text: "Snowfall warning", kind: "WEATHER", severity: 3 }, { text: "Hwy 401 closed", kind: "ROAD", severity: 3 }]),
    "Chance of flurries forecast today. Snowfall warning in effect. Hwy 401 closed.");
  assert.equal(defaultDisruptions({ ...w, forecastSummary: "Sunny" }, []), "");
});

test("short address keeps street number and name", () => {
  assert.equal(shortAddress("3350, American Drive, Malton, Mississauga, Peel Region, Ontario, L4V 1G3, Canada"), "3350 American Drive");
  assert.equal(shortAddress("Rue Monterey, Laval"), "Rue Monterey");
});
