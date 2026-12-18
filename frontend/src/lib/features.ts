/*
 * The features an admin can switch on or off, for everyone or for one person. Shared by the server (which
 * enforces them) and the browser (which hides what is off). 'access' is the account itself.
 */

export const FEATURES = [
  { key: "news", label: "News", help: "News, Breaking, Latest & Trending, stories, search and saved stories" },
  { key: "map", label: "Live map", help: "The incident map and its feeds" },
  { key: "locations", label: "Saved locations", help: "Saving places on the map" },
  { key: "alerts", label: "Phone alerts", help: "Push alerts for incidents near saved places" },
  { key: "briefing", label: "Daily briefing", help: "The daily briefing composer" },
  { key: "address_search", label: "Address search", help: "Finding an address on the map" },
  { key: "directions", label: "Driving distance", help: "Driving distance and time to an incident" },
] as const;

export type FeatureKey = (typeof FEATURES)[number]["key"];
export const FEATURE_KEYS = FEATURES.map((f) => f.key) as FeatureKey[];

/** Site-wide only: whether new people can create accounts with email and password. */
export const SIGNUPS = "signups";
/** Per person only: whether the account may use the site at all. */
export const ACCESS = "access";

export type FeatureMap = Record<FeatureKey, boolean>;

/** Which feature a page or API path belongs to, if any. Paths not listed (settings, welcome, about…) are always open. */
export function featureFor(path: string): FeatureKey | null {
  const is = (...p: string[]) => p.some((x) => path === x || path.startsWith(`${x}/`));
  if (path === "/" || is("/api/incidents", "/api/map")) return "map";
  if (is("/api/offices")) return "locations";
  if (is("/api/push")) return "alerts";
  if (is("/briefing", "/api/briefing")) return "briefing";
  if (is("/api/geocode")) return "address_search";
  if (is("/api/route")) return "directions";
  if (is("/news", "/breaking", "/top", "/latest", "/trending", "/story", "/article", "/category", "/country", "/region",
         "/search", "/explore", "/saved",
         "/api/articles", "/api/breaking", "/api/categories", "/api/countries", "/api/home", "/api/publishers",
         "/api/regions", "/api/search", "/api/stories", "/api/trending", "/api/refresh")) return "news";
  return null;
}

/** The page a nav link opens belongs to which feature (for hiding links to switched-off features). */
export const navFeature = (href: string) => featureFor(href.split("?")[0]);
