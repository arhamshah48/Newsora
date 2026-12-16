import data from "./data/countries.json";
import { reEscape, tokens } from "./text";

/**
 * Detects which countries an article is about using a gazetteer derived from Natural Earth (names,
 * demonyms, capitals, major cities, sub-national units). Coordinates are country label points and are
 * only ever used as country-level indicators, never as precise event locations.
 */
export interface Country { iso2: string; name: string; region: string; lat: number; lon: number; aliases: string[] }

export const REGION_NAMES: Record<string, string> = {
  canada: "Canada", "united-states": "United States", india: "India", europe: "Europe",
  "middle-east": "Middle East", "asia-pacific": "Asia-Pacific", africa: "Africa", "latin-america": "Latin America",
};

/** Phrases consumed so that a shorter alias inside them does not fire. Value = region slug, ISO code, or "". */
const BLOCKERS: Record<string, string> = {
  "Latin America": "latin-america", "Latin American": "latin-america", "South America": "latin-america",
  "South American": "latin-america", "Central America": "latin-america", "North America": "",
  "Middle East": "middle-east", "Middle Eastern": "middle-east", "Indian Ocean": "", "New Jersey": "US",
  "New Mexico": "US", "New England": "US", "Native American": "US", "Asian American": "US",
  "European Union": "europe", EU: "europe", Europe: "europe", European: "europe", Eurozone: "europe", NATO: "",
  Africa: "africa", African: "africa", "Sub-Saharan": "africa", Asia: "asia-pacific", Asian: "asia-pacific",
  "Asia-Pacific": "asia-pacific", Pacific: "asia-pacific", "Gulf states": "middle-east", Arab: "middle-east",
  Caribbean: "latin-america", "Indian Premier League": "IN", "Washington Post": "", "New York Times": "",
  "Jordan Peterson": "", "Michael Jordan": "", "Paris Hilton": "", "Chad Smith": "",
};

export const COUNTRIES: Country[] = data as Country[];
const BY_ISO = new Map(COUNTRIES.map((c) => [c.iso2, c]));
const ALIAS_TO_ISO = new Map<string, string>();
for (const c of COUNTRIES) for (const a of c.aliases) if (!ALIAS_TO_ISO.has(a)) ALIAS_TO_ISO.set(a, c.iso2);

export const GEO_TOKENS = new Set<string>();
for (const a of ALIAS_TO_ISO.keys()) for (const t of tokens(a)) GEO_TOKENS.add(t);

const ALL_PHRASES = [...ALIAS_TO_ISO.keys(), ...Object.keys(BLOCKERS)].sort((a, b) => b.length - a.length);
const PATTERN = new RegExp(`(?<![\\p{L}\\p{N}])(${ALL_PHRASES.map(reEscape).join("|")})(?![\\p{L}\\p{N}])`, "gu");

export const byIso = (iso2: string | null | undefined) => (iso2 ? BY_ISO.get(iso2.toUpperCase()) ?? null : null);
export const isValidIso = (iso2: string | null | undefined) => !!iso2 && BY_ISO.has(iso2.toUpperCase());
export const countryName = (iso2: string | null | undefined) => byIso(iso2)?.name ?? null;

/** Region slug used for navigation (canada / united-states / india / europe / …). */
export function navRegionOf(iso2: string | null | undefined): string | null {
  if (!iso2) return null;
  if (iso2 === "CA") return "canada";
  if (iso2 === "US") return "united-states";
  if (iso2 === "IN") return "india";
  return byIso(iso2)?.region ?? null;
}

export function countriesInRegion(slug: string): string[] {
  if (slug === "canada") return ["CA"];
  if (slug === "united-states") return ["US"];
  if (slug === "india") return ["IN"];
  return COUNTRIES.filter((c) => c.region === slug).map((c) => c.iso2);
}

const phraseCache = new Map<string, string | null>();
/** ISO code if the whole phrase is a known place alias (used by search). */
export function isoForPhrase(phrase: string | null | undefined): string | null {
  if (!phrase) return null;
  const p = phrase.trim();
  const cached = phraseCache.get(p);
  if (cached !== undefined) return cached;
  let iso = ALIAS_TO_ISO.get(p) ?? null;
  if (!iso) {
    outer: for (const c of COUNTRIES) {
      if (c.name.toLowerCase() === p.toLowerCase() || (p.length === 2 && p === p.toUpperCase() && c.iso2 === p)) { iso = c.iso2; break; }
      for (const a of c.aliases) if (a.length > 3 && a.toLowerCase() === p.toLowerCase()) { iso = c.iso2; break outer; }
    }
  }
  if (phraseCache.size > 50_000) phraseCache.clear();
  phraseCache.set(p, iso);
  return iso;
}

export interface GeoResult { countries: string[]; primary: string | null; region: string | null }

function scan(text: string | null | undefined, weight: number, scores: Map<string, number>, regionScores: Map<string, number>) {
  if (!text || !text.trim()) return;
  PATTERN.lastIndex = 0;
  for (const m of text.matchAll(PATTERN)) {
    const hit = m[1];
    let iso = ALIAS_TO_ISO.get(hit);
    if (!iso) {
      const blocker = BLOCKERS[hit];
      if (!blocker) continue;
      if (blocker.length === 2) iso = blocker;
      else { regionScores.set(blocker, (regionScores.get(blocker) ?? 0) + weight); continue; }
    }
    scores.set(iso, (scores.get(iso) ?? 0) + weight);
  }
}

/** Detect mentioned countries; title mentions weigh 3x more than description mentions. */
export function analyzeGeo(title: string | null, description: string | null): GeoResult {
  const scores = new Map<string, number>();
  const regionScores = new Map<string, number>();
  scan(title, 3, scores, regionScores);
  scan(description, 1, scores, regionScores);
  if (scores.size === 0) {
    let region: string | null = null, best = -1;
    for (const [r, s] of regionScores) if (s > best) { best = s; region = r; }
    return { countries: [], primary: null, region };
  }
  // Stable sort keeps first-mention order among ties.
  const ordered = [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  return { countries: ordered, primary: ordered[0], region: navRegionOf(ordered[0]) };
}
