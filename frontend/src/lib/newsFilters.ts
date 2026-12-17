import type { MapEventType, Story, Topic } from "@/lib/types";
import { REGIONS } from "@/lib/taxonomy";

export type RegionSlug = (typeof REGIONS)[number]["slug"];

/** Topics offered in the /news filter bar (category slugs with short labels). */
export const TOPIC_FILTERS = [
  { slug: "world", label: "World" },
  { slug: "politics", label: "Politics" },
  { slug: "business", label: "Business" },
  { slug: "technology", label: "Technology" },
  { slug: "science", label: "Science" },
  { slug: "health", label: "Health" },
  { slug: "environment", label: "Climate" },
  { slug: "cybersecurity", label: "Cyber" },
  { slug: "sports", label: "Sports" },
  { slug: "entertainment", label: "Culture" },
] as const;

export type TopicSlug = (typeof TOPIC_FILTERS)[number]["slug"];

export const REGION_FILTERS = REGIONS.map((r) => ({ slug: r.slug as RegionSlug, label: r.name }));

/** Camera for each region on the world map. */
export const REGION_VIEW: Record<RegionSlug, { center: [number, number]; zoom: number }> = {
  canada: { center: [-96, 60], zoom: 2.1 },
  "united-states": { center: [-98, 39], zoom: 2.6 },
  india: { center: [79, 22], zoom: 3.4 },
  europe: { center: [14, 51], zoom: 2.7 },
  "middle-east": { center: [44, 28], zoom: 3 },
  "asia-pacific": { center: [118, 8], zoom: 1.7 },
  africa: { center: [20, 2], zoom: 2.1 },
  "latin-america": { center: [-68, -14], zoom: 1.9 },
};

/** Map marker layers that correspond to a topic; topics without one fall back to the stories on screen. */
export const TOPIC_MARKERS: Partial<Record<TopicSlug, MapEventType[]>> = {
  business: ["ECONOMIC"],
  cybersecurity: ["CYBER"],
  environment: ["DISASTER", "WEATHER"],
};

export function isRegion(v: string | null): v is RegionSlug {
  return !!v && REGION_FILTERS.some((r) => r.slug === v);
}
export function isTopic(v: string | null): v is TopicSlug {
  return !!v && TOPIC_FILTERS.some((t) => t.slug === v);
}
export function topicLabel(slug: string | null) {
  return TOPIC_FILTERS.find((t) => t.slug === slug)?.label ?? null;
}

/** "technology" also covers stories filed under AI. */
export function inTopic(category: string | null | undefined, topic: TopicSlug) {
  return category === topic || (topic === "technology" && category === "ai");
}

export function matchesTerm(story: Story, term: string) {
  const t = term.toLowerCase();
  return story.headline.toLowerCase().includes(t) || story.keywords?.some((k) => k.toLowerCase().includes(t));
}

/**
 * Momentum tier from the server's trending score (independent publishers, stories, volume and growth
 * against the previous 48 hours), relative to the strongest topic in view.
 */
export function momentum(t: Topic, top: number): 1 | 2 | 3 {
  const r = top > 0 ? t.score / top : 0;
  return r >= 0.75 ? 3 : r >= 0.45 ? 2 : 1;
}
