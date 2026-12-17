"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowLeft, Building2, ExternalLink, MapPin, PlugZap } from "lucide-react";
import type { Incident } from "@/lib/types";
import { type Office, type OfficeItem } from "@/lib/alerts";
import { utilitiesAt } from "@/lib/utilities";
import { xAccountsAt, xUrl } from "@/lib/xAccounts";
import { IncidentRow, fmtKm } from "./IncidentRow";
import KindFilter, { countKinds, type KindState } from "./KindFilter";

export const OFFICE_RANGES = [5, 10, 25, 50, 100];

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow"
       className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] text-muted transition-colors hover:border-accent/50 hover:text-accent">
      {children}<ExternalLink className="h-2.5 w-2.5" aria-hidden />
    </a>
  );
}

export default function OfficeView({ office, items, rangeKm, setRangeKm, kinds, setKinds, onOpen, onBack, selectedId, fresh }: {
  office: Office;
  items: OfficeItem[];        // already limited to the range, not yet to the categories
  rangeKm: number;
  setRangeKm: (km: number) => void;
  kinds: KindState;
  setKinds: (k: KindState) => void;
  onOpen: (i: Incident) => void;
  onBack: () => void;
  selectedId: string | null;
  fresh: Set<string>;
}) {
  const [sort, setSort] = useState<"near" | "severity">("near");
  const counts = useMemo(() => countKinds(items, (x) => x.incident.kind), [items]);
  const list = useMemo(() => {
    const f = items.filter((x) => kinds[x.incident.kind]);
    return f.sort((a, b) => sort === "near"
      ? a.km - b.km || b.incident.severity - a.incident.severity
      : b.incident.severity - a.incident.severity || a.km - b.km);
  }, [items, kinds, sort]);
  const alerts = list.filter((x) => x.alert).length;
  const utilities = utilitiesAt(office.lat, office.lon);
  const accounts = xAccountsAt(office.lat, office.lon);

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <button onClick={onBack} className="press mt-0.5 rounded-md border border-line p-1.5 text-muted hover:text-ink" aria-label="Back to all offices">
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Building2 className="h-4 w-4 shrink-0 text-accent" aria-hidden />
            <span className="truncate">{office.name}</span>
          </h3>
          {office.address && <p className="truncate text-[11px] text-faint">{office.address}</p>}
          <p className="mt-1 text-xs text-muted">
            {list.length} incident{list.length === 1 ? "" : "s"} within {rangeKm} km
            {" · "}<span className={clsx(alerts > 0 && "font-medium text-developing")}>{alerts} inside the {fmtKm(office.radiusKm)} alert radius</span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-muted">
          <MapPin className="h-3.5 w-3.5" aria-hidden /> Within
          <select value={rangeKm} onChange={(e) => setRangeKm(Number(e.target.value))}
                  className="h-7 rounded-md border border-line bg-surface px-1.5 text-xs text-ink">
            {OFFICE_RANGES.map((r) => <option key={r} value={r}>{r} km</option>)}
          </select>
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value as "near" | "severity")} aria-label="Sort"
                className="h-7 rounded-md border border-line bg-surface px-1.5 text-xs text-ink">
          <option value="near">Nearest first</option><option value="severity">Most severe first</option>
        </select>
      </div>
      <KindFilter kinds={kinds} setKinds={setKinds} counts={counts} />

      {(utilities.length > 0 || accounts.length > 0) && (
        <div className="space-y-1.5 rounded-md border border-line bg-surface/60 p-2.5">
          {utilities.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-faint">
              <PlugZap className="h-3.5 w-3.5 text-[#facc15]" aria-hidden /> Power outage map:
              {utilities.map((u) => <ExtLink key={u.name} href={u.url}>{u.name}</ExtLink>)}
            </div>
          )}
          {accounts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-faint">
              <span className="font-semibold">𝕏</span> Live updates:
              {accounts.map((a) => <ExtLink key={a.handle} href={xUrl(a.handle)}>@{a.handle}</ExtLink>)}
            </div>
          )}
        </div>
      )}

      {list.length === 0 ? (
        <p className="rounded-md border border-line bg-surface p-4 text-center text-xs text-muted">
          Nothing in these categories within {rangeKm} km right now. Widen the distance or show more categories.
        </p>
      ) : (
        <ul className="stagger space-y-2">
          {list.map(({ incident: i, km, inside, alert }) => (
            <IncidentRow key={i.id} i={i} selected={selectedId === i.id} onClick={() => onOpen(i)} fresh={fresh.has(i.id)}
              extra={
                <span className={clsx("mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium",
                  alert ? "bg-developing/15 text-developing" : "bg-accent/10 text-accent")}>
                  <MapPin className="h-3 w-3" aria-hidden />
                  {inside ? `${office.name} is inside this alert area` : `${fmtKm(km)} from ${office.name}`}
                  {alert && !inside && " · within alert radius"}
                </span>
              } />
          ))}
        </ul>
      )}
    </div>
  );
}
