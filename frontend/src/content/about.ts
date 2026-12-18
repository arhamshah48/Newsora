/**
 * The About page's own words. Edit here: the page shows only what is filled in, so leave a field null rather than
 * writing placeholder text.
 */

export const MAKER = {
  name: "Arham Shah",
  initials: "AS",
  /** A short note in your own words, shown under your name. null hides it. */
  note: null as string | null,
  /** Where you're based, e.g. "Toronto". null hides it. */
  basedIn: null as string | null,
  links: [{ label: "GitHub", href: "https://github.com/arhamshah48" }] as { label: string; href: string }[],
};

export interface Stop { date: string; title: string; items: string[] }

/** The build so far, one stop per day, from the project's history. Newest last. */
export const ROUTE: Stop[] = [
  {
    date: "2026-12-16",
    title: "A newsroom that runs for free",
    items: [
      "Headlines from publishers' own feeds, grouped so each event shows up once",
      "Moved onto Vercel and Supabase, so it costs nothing to run",
      "A live incident map of Canada with alerts near the places you save",
      "The daily briefing: a ready-to-send summary for your locations",
    ],
  },
  {
    date: "2026-12-17",
    title: "Newsora gets its name",
    items: [
      "Road closures from cities, and Hydro-Québec power outages",
      "A view for each saved location, with nearby incidents and distances",
      "The orbital-globe logo, four colour themes and an editorial front page",
    ],
  },
  {
    date: "2026-12-18",
    title: "The map grows up",
    items: [
      "Street-map colours, and driving time and route to any incident",
      "Wildfires, weather warning areas and address search",
      "Background alerts on your phone, and free accounts for everyone",
      "Your own countries first, with each country's sources ranked by how many read and trust them",
    ],
  },
];
