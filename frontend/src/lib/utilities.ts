/*
 * Electricity utilities' official outage maps, by service area.
 * Only Hydro-Québec publishes outage data under an open licence, so it is the only utility ingested.
 * Toronto Hydro's terms of use forbid copying, storing or re-posting its site content (outage map included)
 * without written consent, and Alectra, Enova, Energy+ and Hydro One publish no open feed, so for those the
 * app links to the utility's own outage map instead of copying it.
 * Areas are coarse boxes [minLat, minLon, maxLat, maxLon]: near a boundary more than one utility is shown,
 * because which one serves a given address is only certain on the utility's own site.
 */
export interface Utility { name: string; url: string }

const TORONTO_HYDRO: Utility = { name: "Toronto Hydro", url: "https://outagemap.torontohydro.com/" };
const ALECTRA: Utility = { name: "Alectra Utilities", url: "https://alectrautilities.com/outages-safety" };
const ENOVA: Utility = { name: "Enova Power", url: "https://enovapower.com/outages-and-safety/power-outages-and-outage-safety/" };
const ENERGY_PLUS: Utility = { name: "Energy+", url: "https://energyplus.ca/" };
const HYDRO_ONE: Utility = { name: "Hydro One", url: "https://www.hydroone.com/power-outages-and-safety/outage-tools" };
const HYDRO_QUEBEC: Utility = { name: "Hydro-Québec", url: "https://infopannes.solutions.hydroquebec.com/info-pannes?langue=en" };

const AREAS: { box: [number, number, number, number]; utility: Utility }[] = [
  { box: [43.58, -79.615, 43.86, -79.11], utility: TORONTO_HYDRO },
  // Alectra: Mississauga and Brampton; Vaughan, Markham and Richmond Hill; Hamilton; Guelph.
  { box: [43.47, -79.9, 43.85, -79.54], utility: ALECTRA },
  { box: [43.78, -79.65, 43.98, -79.17], utility: ALECTRA },
  { box: [43.15, -80.05, 43.35, -79.65], utility: ALECTRA },
  { box: [43.48, -80.33, 43.6, -80.15], utility: ALECTRA },
  { box: [43.38, -80.62, 43.53, -80.4], utility: ENOVA },        // Kitchener, Waterloo, Wilmot
  { box: [43.32, -80.4, 43.45, -80.22], utility: ENERGY_PLUS },  // Cambridge, North Dumfries
];

// Rough: southern Québec east of the Ontario border, plus everything north of the Ottawa River's upper reach.
const inQuebec = (lat: number, lon: number) => lat < 62.6 && lon < -57.1 && ((lat > 45 && lon > -74.4) || (lat > 46.3 && lon > -79.5));
const inOntario = (lat: number, lon: number) => lat > 41.6 && lat < 56.9 && lon > -95.2 && lon < -74.3 && !inQuebec(lat, lon);

/** The utilities whose outage maps cover a point, most local first. Empty outside Ontario and Québec. */
export function utilitiesAt(lat: number, lon: number): Utility[] {
  const out: Utility[] = [];
  for (const a of AREAS) {
    const [s, w, n, e] = a.box;
    if (lat >= s && lat <= n && lon >= w && lon <= e && !out.includes(a.utility)) out.push(a.utility);
  }
  if (inQuebec(lat, lon)) out.push(HYDRO_QUEBEC);
  // Hydro One serves most of rural Ontario; show it where no local utility matched.
  if (!out.length && inOntario(lat, lon)) out.push(HYDRO_ONE);
  return out;
}
