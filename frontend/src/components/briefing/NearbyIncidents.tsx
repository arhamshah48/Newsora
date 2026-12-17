"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Check, ChevronDown, Map as MapIcon, MapPin, Plus } from "lucide-react";
import { officeItems, type Office, type OfficeItem } from "@/lib/alerts";
import { useIncidents } from "@/components/dashboard/useIncidents";
import { KIND } from "@/components/dashboard/kinds";
import { SeverityBadge, fmtKm } from "@/components/dashboard/IncidentRow";
import KindFilter, { ALL_KINDS, countKinds, type KindState } from "@/components/dashboard/KindFilter";
import { OFFICE_RANGES } from "@/components/dashboard/OfficeView";

/** The line an incident adds to the Disruptions field; it sits in that office's row, so the distance needs no office name. */
export function disruptionLine(x: OfficeItem): string {
  const i = x.incident;
  const what = i.kind === "WEATHER" ? `${i.title.replace(/\.$/, "")} in effect` : `${i.title.replace(/\.$/, "")}${i.area ? ` – ${i.area}` : ""}`;
  return x.inside ? `${what}.` : `${what} (${fmtKm(x.km)} away).`;
}

/**
 * The live map's office view, inside a briefing office card: every active incident around the office,
 * nearest first, with its distance. "Add" puts a ready-made line into the Disruptions field.
 */
export default function NearbyIncidents({ office, disruptions, onAdd }: {
  office: Office; disruptions: string; onAdd: (line: string) => void;
}) {
  const { data, isLoading, isError } = useIncidents(0);
  const [rangeKm, setRangeKm] = useState(10);
  const [kinds, setKinds] = useState<KindState>(ALL_KINDS);
  const [showAll, setShowAll] = useState(false);
  const items = useMemo(() => officeItems(office, data?.incidents ?? [], rangeKm), [office, data, rangeKm]);
  const counts = useMemo(() => countKinds(items, (x) => x.incident.kind), [items]);
  const list = useMemo(() => items.filter((x) => kinds[x.incident.kind]).sort((a, b) => a.km - b.km || b.incident.severity - a.incident.severity),
    [items, kinds]);
  const inRadius = list.filter((x) => x.alert).length;
  const shown = showAll ? list : list.slice(0, 5);

  return (
    <div className="mt-3 rounded-md border border-line bg-bg/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <MapPin className="h-3.5 w-3.5 text-accent" aria-hidden /> Near this office
          </div>
          <p className="mt-0.5 text-[11px] text-muted">
            {isLoading ? "Loading incidents…" : isError ? "Can't reach the incident service right now." : <>
              {list.length} incident{list.length === 1 ? "" : "s"} within {rangeKm} km
              {" · "}<span className={clsx(inRadius > 0 && "font-medium text-developing")}>{inRadius} inside the {fmtKm(office.radiusKm)} alert radius</span>
            </>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={rangeKm} onChange={(e) => setRangeKm(Number(e.target.value))} aria-label="Distance from office"
                  className="h-7 rounded-md border border-line bg-surface px-1.5 text-xs text-ink">
            {OFFICE_RANGES.map((r) => <option key={r} value={r}>Within {r} km</option>)}
          </select>
          <Link href={`/?office=${encodeURIComponent(office.id)}`}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-line px-2 text-xs text-muted hover:border-accent/50 hover:text-accent">
            <MapIcon className="h-3.5 w-3.5" aria-hidden /> Open on map
          </Link>
        </div>
      </div>

      <div className="mt-2"><KindFilter kinds={kinds} setKinds={setKinds} counts={counts} /></div>

      {!isLoading && list.length === 0 && (
        <p className="mt-2 text-[11px] text-faint">Nothing in these categories within {rangeKm} km. Widen the distance or show more categories.</p>
      )}
      {shown.length > 0 && (
        <ul className="stagger mt-2 space-y-1.5">
          {shown.map((x) => {
            const i = x.incident;
            const k = KIND[i.kind];
            const Icon = k.icon;
            const line = disruptionLine(x);
            const added = disruptions.includes(line.replace(/\.$/, ""));
            return (
              <li key={i.id} className="flex items-start gap-2 rounded-md border border-line bg-surface px-2.5 py-2" style={{ boxShadow: `inset 3px 0 0 ${k.color}` }}>
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${k.color}22`, color: k.color }}>
                  <Icon className="h-3 w-3" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium leading-snug text-ink">{i.title}</span>
                    <SeverityBadge s={i.severity} />
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                    <span className={clsx("inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium",
                      x.alert ? "bg-developing/15 text-developing" : "bg-accent/10 text-accent")}>
                      <MapPin className="h-3 w-3" aria-hidden />
                      {x.inside ? "Office is inside this area" : `${fmtKm(x.km)} away`}{x.alert && !x.inside && " · within alert radius"}
                    </span>
                    <span className="text-faint">{i.area ? `${i.area} · ` : ""}{i.publisher}</span>
                  </span>
                </span>
                <button type="button" onClick={() => !added && onAdd(line)} disabled={added}
                        title={added ? "Already in Disruptions" : `Add to Disruptions: ${line}`}
                        className={clsx("press inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                          added ? "border-emerald-500/40 text-emerald-500" : "border-line text-muted hover:border-accent/50 hover:text-accent")}>
                  {added ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />} {added ? "Added" : "Add"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > 5 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-2 inline-flex items-center gap-1 text-xs text-accent">
          <ChevronDown className={clsx("h-3.5 w-3.5 transition-transform", showAll && "rotate-180")} aria-hidden />
          {showAll ? "Show fewer" : `Show all ${list.length}`}
        </button>
      )}
    </div>
  );
}
