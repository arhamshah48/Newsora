"use client";

import clsx from "clsx";
import type { IncidentKind } from "@/lib/types";
import { KINDS } from "./kinds";

export type KindState = Record<IncidentKind, boolean>;
export const ALL_KINDS: KindState = { POLICE: true, WEATHER: true, ROAD: true, POWER: true, DISASTER: true };

export function countKinds<T>(items: T[], kindOf: (t: T) => IncidentKind): Record<IncidentKind, number> {
  const c: Record<IncidentKind, number> = { POLICE: 0, WEATHER: 0, ROAD: 0, POWER: 0, DISASTER: 0 };
  for (const t of items) c[kindOf(t)]++;
  return c;
}

/**
 * Category filter for the alert and incident lists. It shares its state with the map's chips, so the map and
 * the list always show the same categories. With everything shown, tapping a category narrows to it; tapping
 * others adds them; tapping the last selected one, or "All", shows everything again.
 */
export default function KindFilter({ kinds, setKinds, counts }: {
  kinds: KindState;
  setKinds: (k: KindState) => void;
  counts: Record<IncidentKind, number>;
}) {
  const all = KINDS.every((k) => kinds[k.kind]);
  const tap = (kind: IncidentKind) => {
    if (all) { setKinds(Object.fromEntries(KINDS.map((k) => [k.kind, k.kind === kind])) as KindState); return; }
    const next = { ...kinds, [kind]: !kinds[kind] };
    setKinds(KINDS.some((k) => next[k.kind]) ? next : ALL_KINDS);
  };
  return (
    <div role="group" aria-label="Filter by category" className="flex flex-wrap items-center gap-1.5">
      <button onClick={() => setKinds(ALL_KINDS)} aria-pressed={all}
              className={clsx("press rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                all ? "border-accent/60 bg-accent/10 text-accent" : "border-line text-muted hover:text-ink")}>
        All
      </button>
      {KINDS.map((k) => {
        const selected = !all && kinds[k.kind];
        const Icon = k.icon;
        return (
          <button key={k.kind} onClick={() => tap(k.kind)} aria-pressed={selected}
                  style={selected ? { borderColor: `${k.color}aa`, backgroundImage: `linear-gradient(${k.color}2e, ${k.color}2e)` } : undefined}
                  className={clsx("press inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium transition-colors",
                    selected ? "text-ink" : all ? "border-line text-muted hover:text-ink" : "border-line text-faint hover:text-muted")}>
            <Icon className="h-3 w-3" style={{ color: all || selected ? k.color : undefined }} aria-hidden />
            {k.label}
            <span className="tabular-nums text-faint">{counts[k.kind]}</span>
          </button>
        );
      })}
    </div>
  );
}
