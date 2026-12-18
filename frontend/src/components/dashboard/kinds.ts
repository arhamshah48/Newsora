import { CloudLightning, Construction, Siren, Activity, PlugZap, Flame, type LucideIcon } from "lucide-react";
import type { IncidentKind } from "@/lib/types";

export const KINDS: { kind: IncidentKind; label: string; short: string; color: string; icon: LucideIcon; source: string }[] = [
  { kind: "POLICE", label: "Police", short: "Police", color: "#60a5fa", icon: Siren, source: "Toronto Police Service" },
  { kind: "WEATHER", label: "Weather", short: "Weather", color: "#c084fc", icon: CloudLightning, source: "Environment Canada" },
  { kind: "ROAD", label: "Roads", short: "Roads", color: "#fb923c", icon: Construction, source: "City of Toronto, Region of Waterloo, Cambridge, Brampton, DriveBC" },
  { kind: "POWER", label: "Power", short: "Power", color: "#facc15", icon: PlugZap, source: "Hydro-Québec. Ontario utilities (Toronto Hydro, Alectra, Hydro One) publish no open feed: open an office to get links to their outage maps" },
  { kind: "FIRE", label: "Wildfires", short: "Fires", color: "#ef6c1a", icon: Flame, source: "BC Wildfire Service, Natural Resources Canada (CWFIS)" },
  { kind: "DISASTER", label: "Quakes & disasters", short: "Quakes", color: "#f87171", icon: Activity, source: "USGS, GDACS" },
];
export const KIND = Object.fromEntries(KINDS.map((k) => [k.kind, k])) as Record<IncidentKind, (typeof KINDS)[number]>;

export const SEVERITY = [
  null,
  { label: "Info", className: "bg-raised text-muted border-line" },
  { label: "Minor", className: "bg-accent/10 text-accent border-accent/30" },
  { label: "Moderate", className: "bg-developing/10 text-developing border-developing/40" },
  { label: "Severe", className: "bg-breaking/15 text-breaking border-breaking/50" },
] as const;

/**
 * Environment Canada's own alert colours, so the map reads like weather.gc.ca: warnings red, watches yellow,
 * advisories grey, special weather statements pale grey. Non-weather areas keep their kind colour.
 */
export const WEATHER_TIERS = [
  { key: "warning", label: "Warning", color: "#D32F2F" },
  { key: "watch", label: "Watch", color: "#F2B705" },
  { key: "advisory", label: "Advisory", color: "#7B8794" },
  { key: "statement", label: "Statement", color: "#A9B1BB" },
] as const;
export function weatherTier(title: string) {
  const t = title.toLowerCase();
  return WEATHER_TIERS.find((w) => t.includes(w.key)) ?? WEATHER_TIERS[3];
}
