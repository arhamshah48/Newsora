"use client";

import clsx from "clsx";
import type { Incident } from "@/lib/types";
import TimeAgo from "@/components/ui/TimeAgo";
import { KIND, SEVERITY } from "./kinds";

export function SeverityBadge({ s }: { s: Incident["severity"] }) {
  const v = SEVERITY[s]!;
  return <span className={clsx("shrink-0 rounded-full border px-1.5 py-px text-[10px] font-semibold", v.className)}>{v.label}</span>;
}

export function fmtKm(km: number) { return km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`; }

export function IncidentRow({ i, onClick, selected, extra, fresh = false }: { i: Incident; onClick: () => void; selected: boolean; extra?: React.ReactNode; fresh?: boolean }) {
  const k = KIND[i.kind];
  const Icon = k.icon;
  return (
    <li className={clsx(fresh && "animate-riseIn")}>
      <button onClick={onClick}
              style={{ boxShadow: `inset 3px 0 0 ${k.color}` }}
              className={clsx("press lift flex w-full gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
                selected ? "border-accent/60 bg-accent/5" : i.severity === 4 && i.active ? "border-breaking/30 bg-breaking/[.04] hover:border-breaking/50" : "border-line bg-surface hover:border-faint",
                fresh && "animate-flashIn")}>
        <span className={clsx("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full", i.severity === 4 && i.active && "radar-ping")}
              style={{ backgroundColor: `${k.color}22`, color: k.color }}>
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className={clsx("text-[13px] font-medium leading-snug text-ink", !i.active && "opacity-60")}>{i.title}</span>
            <SeverityBadge s={i.severity} />
          </span>
          {i.area && <span className="mt-0.5 block truncate text-xs text-muted">{i.area}</span>}
          {extra}
          <span className="mt-1 flex items-center gap-1.5 text-[11px] text-faint">
            {fresh && <span className="rounded bg-accent/15 px-1 font-medium text-accent">New</span>}
            <span>{i.publisher}</span>
            {(i.updatedAt ?? i.startsAt) && <>·<TimeAgo iso={i.updatedAt ?? i.startsAt} /></>}
            {!i.active && <span className="rounded bg-raised px-1">cleared</span>}
          </span>
        </span>
      </button>
    </li>
  );
}
