/*
 * Everything an admin can switch on or off, for everyone, for a group or for one person. Shared by the server
 * (which enforces it) and the browser (which hides what is off). Keys are lower-case with underscores.
 *
 * Most switches have a parent: a news page, category or region is off whenever News is off, and a map layer is
 * off whenever the live map is. 'access' (the whole account) and 'signups' (new accounts) are separate.
 */

export interface FeatureDef { key: string; label: string; help?: string; parent?: string }
export interface FeatureGroup { id: string; title: string; help: string; items: FeatureDef[] }

const CATEGORIES: [string, string][] = [
  ["world", "World"], ["politics", "Politics"], ["business", "Business & Finance"], ["technology", "Technology"],
  ["ai", "Artificial Intelligence"], ["cybersecurity", "Cybersecurity"], ["science", "Science & Space"], ["health", "Health"],
  ["sports", "Sports"], ["entertainment", "Entertainment"], ["environment", "Environment & Climate"], ["travel", "Travel & Tourism"],
  ["lifestyle", "Lifestyle"], ["education", "Education"],
];
const REGIONS: [string, string][] = [
  ["canada", "Canada"], ["united-states", "United States"], ["india", "India"], ["europe", "Europe"],
  ["middle-east", "Middle East"], ["asia-pacific", "Asia-Pacific"], ["africa", "Africa"], ["latin-america", "Latin America"],
];
/** Map layers, by incident kind. */
export const LAYERS: [string, string][] = [
  ["POLICE", "Police"], ["WEATHER", "Weather"], ["ROAD", "Roads"], ["POWER", "Power"], ["FIRE", "Wildfires"], ["DISASTER", "Quakes & disasters"],
];

const slugKey = (prefix: string, slug: string) => `${prefix}_${slug.replace(/-/g, "_")}`;
export const categoryKey = (slug: string) => slugKey("cat", slug);
export const regionKey = (slug: string) => slugKey("region", slug);
export const layerKey = (kind: string) => slugKey("layer", kind.toLowerCase());

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    id: "main", title: "Main features", help: "Whole areas of the site",
    items: [
      { key: "news", label: "News", help: "Every news page, story and search" },
      { key: "map", label: "Live map", help: "The incident map and its feeds" },
      { key: "locations", label: "Saved locations", help: "Saving places on the map" },
      { key: "alerts", label: "Phone alerts", help: "Push alerts for incidents near saved places" },
      { key: "briefing", label: "Daily briefing", help: "The daily briefing composer" },
      { key: "address_search", label: "Address search", help: "Finding an address on the map" },
      { key: "directions", label: "Driving distance", help: "Driving distance and time to an incident" },
    ],
  },
  {
    id: "pages", title: "News pages", help: "Off whenever News is off",
    items: [
      { key: "breaking", label: "Breaking News", help: "The Breaking page and the breaking strip", parent: "news" },
      { key: "top", label: "Top Stories", parent: "news" },
      { key: "latest", label: "Latest & Trending", parent: "news" },
      { key: "explore", label: "Explore World", parent: "news" },
      { key: "search", label: "Search", parent: "news" },
      { key: "saved", label: "Saved Stories", parent: "news" },
    ],
  },
  { id: "categories", title: "Categories", help: "Category pages; off whenever News is off",
    items: CATEGORIES.map(([s, l]) => ({ key: categoryKey(s), label: l, parent: "news" })) },
  { id: "regions", title: "Regions", help: "Region pages; off whenever News is off",
    items: REGIONS.map(([s, l]) => ({ key: regionKey(s), label: l, parent: "news" })) },
  { id: "layers", title: "Map layers", help: "Incident types on the live map; off whenever the map is off",
    items: LAYERS.map(([k, l]) => ({ key: layerKey(k), label: l, parent: "map" })) },
];

export const ALL_FEATURES: FeatureDef[] = FEATURE_GROUPS.flatMap((g) => g.items);
export const FEATURE_KEYS: string[] = ALL_FEATURES.map((f) => f.key);
const PARENT = new Map(ALL_FEATURES.filter((f) => f.parent).map((f) => [f.key, f.parent!]));
export const parentOf = (key: string) => PARENT.get(key);
export const featureLabel = (key: string) =>
  key === ACCESS ? "Account" : key === SIGNUPS ? "New accounts" : ALL_FEATURES.find((f) => f.key === key)?.label ?? key;
/** The first group, for places that list just the main switches. */
export const FEATURES = FEATURE_GROUPS[0].items;

/** Site-wide only: whether new people can create accounts. */
export const SIGNUPS = "signups";
/** Per person only: whether the account may use the site at all. */
export const ACCESS = "access";

export type FeatureKey = string;
export type FeatureMap = Record<string, boolean>;

/** The switch a page or API path depends on, if any. Paths not listed (settings, welcome, about…) are always open. */
export function featureFor(path: string): FeatureKey | null {
  const is = (...p: string[]) => p.some((x) => path === x || path.startsWith(`${x}/`));
  const sub = (prefix: string) => path.slice(prefix.length).split("/")[0];
  if (path === "/" || is("/api/incidents")) return "map";
  if (is("/api/offices")) return "locations";
  if (is("/api/push")) return "alerts";
  if (is("/briefing", "/api/briefing")) return "briefing";
  if (is("/api/geocode")) return "address_search";
  if (is("/api/route")) return "directions";
  if (is("/breaking", "/api/breaking")) return "breaking";
  if (is("/top", "/api/stories/top")) return "top";
  if (is("/latest", "/trending", "/api/trending")) return "latest";
  if (is("/explore")) return "explore";
  if (is("/search", "/api/search")) return "search";
  if (is("/saved")) return "saved";
  for (const [pre, key] of [["/category/", categoryKey], ["/api/categories/", categoryKey], ["/region/", regionKey], ["/api/regions/", regionKey]] as const) {
    if (path.startsWith(pre)) {
      const k = key(sub(pre));
      return PARENT.has(k) ? k : "news";
    }
  }
  if (is("/news", "/story", "/article", "/country", "/countries", "/category", "/region",
         "/api/articles", "/api/categories", "/api/countries", "/api/home", "/api/publishers",
         "/api/regions", "/api/stories", "/api/refresh", "/api/map")) return "news";
  return null;
}

/** The switch a nav link's page depends on (for hiding links to switched-off pages). */
export const navFeature = (href: string) => featureFor(href.split("?")[0]);
