/*
 * Official X (Twitter) accounts that post live incident updates, by service area.
 * The X API is paid and scraping posts breaks X's terms, so the app never reads posts itself. For an incident
 * it links to an X search of the account's posts that mention the incident's streets or highway, newest first,
 * so the matching post is normally at the top. Without usable street names it links to the account.
 * Areas are coarse bounding boxes [minLat, minLon, maxLat, maxLon]; where two overlap, both accounts are shown.
 */
export interface XAccount { handle: string; name: string }

const AREAS: { box: [number, number, number, number]; kinds?: string[]; roadsOnly?: RegExp; accounts: XAccount[] }[] = [
  { box: [43.58, -79.64, 43.86, -79.11], accounts: [{ handle: "TPSOperations", name: "Toronto Police Operations" }] },
  { box: [43.47, -80.05, 43.97, -79.6], accounts: [{ handle: "PeelPolice", name: "Peel Regional Police" }] },
  { box: [43.3, -80.9, 43.65, -80.2], accounts: [{ handle: "WRPSToday", name: "Waterloo Regional Police" }] },
  { box: [45.5, -73.9, 45.7, -73.52], accounts: [{ handle: "policelaval", name: "Police de Laval" }] },
  { box: [45.4, -73.98, 45.71, -73.47], accounts: [{ handle: "SPVM", name: "Police de Montréal (SPVM)" }] },
  // Provincial highways around the GTA are patrolled by the OPP Highway Safety Division.
  { box: [43.2, -80.6, 44.2, -78.8], kinds: ["ROAD", "POLICE"], roadsOnly: /\b(hwy|highway|qew|dvp|401|403|404|407|409|410|427|400)\b/i,
    accounts: [{ handle: "OPP_HSD", name: "OPP Highway Safety Division" }] },
];

export function xAccountsAt(lat: number, lon: number, opts: { kind?: string; title?: string } = {}): XAccount[] {
  const out: XAccount[] = [];
  for (const a of AREAS) {
    const [s, w, n, e] = a.box;
    if (lat < s || lat > n || lon < w || lon > e) continue;
    if (a.kinds && opts.kind && !a.kinds.includes(opts.kind)) continue;
    if (a.roadsOnly && !a.roadsOnly.test(opts.title ?? "")) continue;
    for (const acc of a.accounts) if (!out.some((o) => o.handle === acc.handle)) out.push(acc);
  }
  return out;
}

export const xUrl = (handle: string) => `https://x.com/${encodeURIComponent(handle)}`;

const STREET_SUFFIX = /^(st|street|ave|avenue|rd|road|dr|drive|blvd|boulevard|cres|crescent|crt|court|ct|pl|place|way|lane|ln|trl|trail|pkwy|parkway|gate|terr|terrace|line|sideroad|cir|circle|sq|square|hwy|highway)\.?$/i;
const SKIP = /^(n|s|e|w|north|south|east|west|and|between|closed|on|at|of|the|to|from|end|lane|restrictions|construction)$/i;

/**
 * Street names (the word before St, Ave, Rd, ...) and highway numbers in an incident's title and area,
 * at most two: "Jane St - Wilson Ave" gives ["Jane", "Wilson"], "Centennial Rd - Pepper Tree Dr" gives
 * ["Centennial", "Pepper Tree"] (searched as a phrase), "Hwy 401 eastbound" gives ["401"].
 */
export function incidentSearchTerms(...texts: (string | null | undefined)[]): string[] {
  const out: string[] = [];
  const add = (t: string) => { if (!out.some((o) => o.toLowerCase() === t.toLowerCase())) out.push(t); };
  for (const text of texts) {
    if (!text) continue;
    for (const m of text.matchAll(/\b(?:hwy|highway)\s*(\d{1,3})\b|\b(qew|dvp)\b|\b(4\d\d)\b/gi)) add(m[1] ?? m[2]?.toUpperCase() ?? m[3]);
    const words = text.replace(/\(\d+\)/g, "").split(/\s+-\s+|[^A-Za-zÀ-ÿ0-9'.]+/).filter(Boolean);
    for (let k = 1; k < words.length; k++) {
      if (!STREET_SUFFIX.test(words[k]) || /^(hwy|highway)$/i.test(words[k])) continue;
      // Walk back over the name ("Pepper Tree" Dr), up to three words, stopping at joiners and other streets.
      const name: string[] = [];
      for (let j = k - 1; j >= 0 && name.length < 3; j--) {
        const w = words[j].replace(/\.$/, "");
        if (SKIP.test(w) || STREET_SUFFIX.test(w) || /^\d/.test(w) || /^[a-z]/.test(w)) break;
        name.unshift(w);
      }
      const joined = name.join(" ");
      if (joined.length >= 2) add(joined);
    }
  }
  return out.slice(0, 2);
}

/** X search for the account's posts mentioning every term, newest first, from the day before the incident began. */
export function xIncidentUrl(handle: string, terms: string[], since?: string | null): string {
  if (terms.length === 0) return xUrl(handle);
  const parts = [`from:${handle}`, ...terms.map((t) => (/\s/.test(t) ? `"${t}"` : t))];
  const t = since ? Date.parse(since) : NaN;
  if (!Number.isNaN(t)) parts.push(`since:${new Date(t - 86_400_000).toISOString().slice(0, 10)}`);
  return `https://x.com/search?q=${encodeURIComponent(parts.join(" "))}&f=live`;
}
