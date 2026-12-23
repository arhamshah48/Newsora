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

/** Milestones for "About the developer", taken from the project's commit history. Newest last. */
export const BUILD_LOG: { date: string; title: string; text: string }[] = [
  { date: "2026-12-16", title: "First version", text: "News gathered from publishers' own feeds and grouped into stories, and a live incident map with alerts for saved locations." },
  { date: "2026-12-17", title: "Newsora gets its name", text: "The orbital globe logo, four colour themes and an editorial front page." },
  { date: "2026-12-18", title: "Wildfires, accounts and trust", text: "Wildfire and weather warning areas, address search, free accounts, and sources ranked by how many people read and trust them." },
  { date: "2026-12-21", title: "Faster and friendlier", text: "Quicker pages, a welcome email, the Daily Briefing refresh and the sign-in screen's world map." },
  { date: "2026-12-22", title: "Easier to start", text: "Countries chosen when you join, and address search that suggests places as you type." },
  { date: "2026-12-23", title: "Built for phones", text: "Plain-language incident details, and a map made to be used with one thumb." },
];
