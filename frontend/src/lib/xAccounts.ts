/*
 * Official X (Twitter) accounts that post live incident updates, by service area.
 * The X API is paid and scraping posts breaks X's terms, so the app never reads posts itself. For an incident it
 * links to the account, whose newest posts come first. (Links to X searches showed nothing to anyone not signed in
 * to X, and street-name searches often missed, so they were dropped.)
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
    // Police accounts don't post about road closures and construction; only highway patrols are shown for roads.
    if (!a.kinds && opts.kind === "ROAD") continue;
    if (a.roadsOnly && !a.roadsOnly.test(opts.title ?? "")) continue;
    for (const acc of a.accounts) if (!out.some((o) => o.handle === acc.handle)) out.push(acc);
  }
  return out;
}

export const xUrl = (handle: string) => `https://x.com/${encodeURIComponent(handle)}`;
