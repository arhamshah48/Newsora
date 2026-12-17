import type { MapEventType } from "@/lib/types";

export const MAP_LAYERS: { type: MapEventType; label: string; color: string; description: string }[] = [
  { type: "MAJOR", label: "Major news events", color: "#3b82f6", description: "Top stories reported by 2+ publishers" },
  { type: "BREAKING", label: "Breaking news", color: "#E65127", description: "Stories currently classified as breaking" },
  { type: "DISASTER", label: "Natural disasters", color: "#F59E0B", description: "USGS earthquakes, GDACS volcanoes/wildfires, and disaster reports" },
  { type: "WEATHER", label: "Weather events", color: "#a78bfa", description: "GDACS cyclones, floods, droughts and severe-weather reports" },
  { type: "ECONOMIC", label: "Economic developments", color: "#34d399", description: "Business and finance stories" },
  { type: "CYBER", label: "Cybersecurity news", color: "#e879f9", description: "Cyber attacks, breaches and vulnerabilities" },
];

export const LAYER_COLOR: Record<MapEventType, string> = Object.fromEntries(MAP_LAYERS.map((l) => [l.type, l.color])) as Record<MapEventType, string>;
