export const CATEGORIES = [
  { slug: "world", name: "World" },
  { slug: "politics", name: "Politics" },
  { slug: "business", name: "Business & Finance" },
  { slug: "technology", name: "Technology" },
  { slug: "ai", name: "Artificial Intelligence" },
  { slug: "cybersecurity", name: "Cybersecurity" },
  { slug: "science", name: "Science & Space" },
  { slug: "health", name: "Health" },
  { slug: "sports", name: "Sports" },
  { slug: "entertainment", name: "Entertainment" },
  { slug: "environment", name: "Environment & Climate" },
  { slug: "travel", name: "Travel & Tourism" },
  { slug: "lifestyle", name: "Lifestyle" },
  { slug: "education", name: "Education" },
] as const;

export const REGIONS = [
  { slug: "canada", name: "Canada", iso: "CA" },
  { slug: "united-states", name: "United States", iso: "US" },
  { slug: "india", name: "India", iso: "IN" },
  { slug: "europe", name: "Europe" },
  { slug: "middle-east", name: "Middle East" },
  { slug: "asia-pacific", name: "Asia-Pacific" },
  { slug: "africa", name: "Africa" },
  { slug: "latin-america", name: "Latin America" },
] as const;

/** Short names used on home sections; "technology" merges in AI for the home highlight. */
export const HOME_SECTION_TITLES: Record<string, string> = {
  world: "World News",
  politics: "Politics",
  business: "Business & Finance",
  technology: "Technology & AI",
  cybersecurity: "Cybersecurity",
  sports: "Sports",
  science: "Science",
  entertainment: "Entertainment",
  environment: "Environment",
};

export function categoryName(slug: string | null | undefined) {
  if (!slug) return null;
  return CATEGORIES.find((c) => c.slug === slug)?.name ?? slug;
}

export function regionName(slug: string | null | undefined) {
  if (!slug) return null;
  if (slug === "north-america") return "North America";
  return REGIONS.find((r) => r.slug === slug)?.name ?? slug;
}
