import type React from "react";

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

/** One hue per category: [shade for the dark theme, shade for the light theme]. Red is kept for breaking news only. */
export const CATEGORY_COLORS: Record<string, [string, string]> = {
  world: ["#38bdf8", "#0369a1"],
  politics: ["#e879f9", "#a21caf"],
  business: ["#34d399", "#047857"],
  technology: ["#a78bfa", "#6d28d9"],
  ai: ["#818cf8", "#4338ca"],
  cybersecurity: ["#2dd4bf", "#0f766e"],
  science: ["#22d3ee", "#0e7490"],
  health: ["#f472b6", "#be185d"],
  sports: ["#fb923c", "#c2410c"],
  entertainment: ["#facc15", "#a16207"],
  environment: ["#4ade80", "#15803d"],
  travel: ["#60a5fa", "#1d4ed8"],
  lifestyle: ["#c084fc", "#7e22ce"],
  education: ["#fbbf24", "#b45309"],
};

/** Inline CSS variables for the `.cat` helpers in globals.css (falls back to the accent colour). */
export function catStyle(slug: string | null | undefined): React.CSSProperties {
  const c = (slug && CATEGORY_COLORS[slug]) || null;
  return c ? ({ "--cat": c[0], "--cat-l": c[1] } as React.CSSProperties) : {};
}
