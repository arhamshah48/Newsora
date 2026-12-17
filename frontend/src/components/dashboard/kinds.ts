import { CloudLightning, Construction, Siren, Activity, PlugZap, type LucideIcon } from "lucide-react";
import type { IncidentKind } from "@/lib/types";

export const KINDS: { kind: IncidentKind; label: string; short: string; color: string; icon: LucideIcon; source: string }[] = [
  { kind: "POLICE", label: "Police", short: "Police", color: "#60a5fa", icon: Siren, source: "Toronto Police Service" },
  { kind: "WEATHER", label: "Weather", short: "Weather", color: "#c084fc", icon: CloudLightning, source: "Environment Canada" },
  { kind: "ROAD", label: "Roads", short: "Roads", color: "#fb923c", icon: Construction, source: "City of Toronto, Region of Waterloo, Cambridge, Brampton, DriveBC" },
  { kind: "POWER", label: "Power", short: "Power", color: "#facc15", icon: PlugZap, source: "Hydro-Québec. Ontario utilities (Toronto Hydro, Alectra, Hydro One) publish no open feed: open an office to get links to their outage maps" },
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
