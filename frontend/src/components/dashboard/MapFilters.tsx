"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { History, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import type { IncidentKind } from "@/lib/types";
import { ALL_KINDS, type KindState } from "./KindFilter";
import type { KINDS } from "./kinds";

type Kind = (typeof KINDS)[number];
export const DEFAULT_MIN_SEV = 2;
const SEVERITIES = [
  { v: 1, label: "All", long: "All levels" },
  { v: 2, label: "Minor +", long: "Minor and up" },
  { v: 3, label: "Moderate +", long: "Moderate and up" },
  { v: 4, label: "Severe", long: "Severe only" },
] as const;

export interface FilterState {
  kinds: KindState; setKinds: (k: KindState) => void;
  minSev: number; setMinSev: (n: number) => void;
  cleared: boolean; setCleared: (b: boolean) => void;
  layers: Kind[]; counts: Record<IncidentKind, number>;
}

/** Tap rule shared by the map bar and the lists: from "all", a type narrows to just it; then taps add or remove; none left means all. */
export function tapKind(f: Pick<FilterState, "kinds" | "setKinds" | "layers">, kind: IncidentKind) {
  const all = f.layers.every((k) => f.kinds[k.kind]);
  if (all) { f.setKinds(Object.fromEntries(f.layers.map((k) => [k.kind, k.kind === kind])) as KindState); return; }
  const next = { ...f.kinds, [kind]: !f.kinds[kind] };
  f.setKinds(f.layers.some((k) => next[k.kind]) ? next : ALL_KINDS);
}

export function changedCount(f: Pick<FilterState, "kinds" | "minSev" | "cleared" | "layers">) {
  return (f.layers.some((k) => !f.kinds[k.kind]) ? 1 : 0) + (f.minSev !== DEFAULT_MIN_SEV ? 1 : 0) + (f.cleared ? 1 : 0);
}

/** The bar that floats over the map: All, one pill per type, and the Filters button. */
export function FilterBar({ f, onOpen, open, extra }: { f: FilterState; onOpen: () => void; open: boolean; extra?: ReactNode }) {
  const all = f.layers.every((k) => f.kinds[k.kind]);
  const n = changedCount(f);
  return (
    <div className="space-y-1.5">
      <div role="toolbar" aria-label="Map filters"
           className="scrollbar-none pointer-events-auto flex touch-pan-x items-center gap-1 overflow-x-auto overscroll-x-contain rounded-2xl border border-line/70 bg-surface/95 p-1 shadow-[0_8px_24px_-12px_rgb(0_0_0/.35)] backdrop-blur md:w-fit md:max-w-full">
        <button type="button" onClick={onOpen} aria-expanded={open} aria-haspopup="dialog" data-filter-trigger
                className={clsx("press relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors",
                  open || n ? "bg-ink text-bg" : "text-ink hover:bg-raised")}>
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden /> Filters
          {n > 0 && <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-signal px-1 text-[10px] text-white">{n}</span>}
        </button>
        <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-line" />
        <button type="button" onClick={() => f.setKinds(ALL_KINDS)} aria-pressed={all}
                className={clsx("press h-8 shrink-0 rounded-xl px-3 text-xs font-medium transition-colors", all ? "bg-raised text-ink" : "text-muted hover:text-ink")}>
          All
        </button>
        {f.layers.map((k) => {
          const on = !all && f.kinds[k.kind];
          const Icon = k.icon;
          return (
            <button key={k.kind} type="button" onClick={() => tapKind(f, k.kind)} aria-pressed={on} title={`${k.label}. Source: ${k.source}`}
                    style={on ? { backgroundColor: `${k.color}24`, boxShadow: `inset 0 0 0 1px ${k.color}88` } : undefined}
                    className={clsx("press inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors",
                      on ? "text-ink" : all ? "text-ink/85 hover:bg-raised" : "text-faint hover:bg-raised hover:text-muted")}>
              <span className="flex h-5 w-5 items-center justify-center rounded-full" style={{ backgroundColor: `${k.color}${all || on ? "2e" : "12"}` }}>
                <Icon className="h-3 w-3" style={{ color: all || on ? k.color : undefined }} aria-hidden />
              </span>
              {k.short}
              <span className="tabular-nums text-faint">{f.counts[k.kind]}</span>
            </button>
          );
        })}
        {extra && <><span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-line" />{extra}</>}
      </div>
      {(f.minSev !== DEFAULT_MIN_SEV || f.cleared) && (
        <div className="pointer-events-auto flex flex-wrap gap-1.5 px-0.5">
          {f.minSev !== DEFAULT_MIN_SEV && (
            <Chip onClear={() => f.setMinSev(DEFAULT_MIN_SEV)}>{SEVERITIES.find((s) => s.v === f.minSev)?.long}</Chip>
          )}
          {f.cleared && <Chip onClear={() => f.setCleared(false)}><History className="h-3 w-3" aria-hidden /> Last 24 hours</Chip>}
        </div>
      )}
    </div>
  );
}

function Chip({ children, onClear }: { children: ReactNode; onClear: () => void }) {
  return (
    <span className="rise inline-flex items-center gap-1 rounded-full border border-signal/40 bg-surface/95 py-0.5 pl-2.5 pr-1 text-[11px] font-medium text-ink shadow-sm backdrop-blur">
      {children}
      <button type="button" onClick={onClear} aria-label="Remove this filter" className="rounded-full p-0.5 text-muted hover:bg-raised hover:text-ink">
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

/** One line in the lists that says what the filters hide and opens the panel. */
export function FilterSummary({ f, onOpen, typesOnly = false }: { f: FilterState; onOpen: () => void; typesOnly?: boolean }) {
  const on = f.layers.filter((k) => f.kinds[k.kind]);
  const n = typesOnly ? (on.length < f.layers.length ? 1 : 0) : changedCount(f);
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-raised/70 px-3 py-2 text-xs">
      <span className="flex min-w-0 items-center gap-2 text-muted">
        <span className="flex shrink-0 -space-x-1" aria-hidden>
          {on.slice(0, 6).map((k) => <span key={k.kind} className="h-3 w-3 rounded-full ring-2 ring-bg" style={{ background: k.color }} />)}
        </span>
        <span>
          {on.length === f.layers.length ? "All types" : `${on.length} of ${f.layers.length} types`}
          {!typesOnly && f.minSev !== DEFAULT_MIN_SEV && `, ${SEVERITIES.find((s) => s.v === f.minSev)?.long.toLowerCase()}`}
          {!typesOnly && f.cleared && ", last 24 hours"}
        </span>
      </span>
      <button type="button" onClick={onOpen} className="shrink-0 font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-signal">
        {n ? "Edit filters" : "Filter"}
      </button>
    </div>
  );
}

/** The panel: severity, time and types. A popover on wide screens, a sheet from the bottom on phones. */
export function FilterPanel({ f, open, onClose }: { f: FilterState; open: boolean; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  // On phones the sheet goes to the page body, above the bottom navigation; wide screens keep it under the bar.
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const set = () => setPhone(mq.matches);
    set(); mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    // Wide screens have no backdrop, so a press anywhere else closes the panel (the Filters button toggles it itself).
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t && !panel.current?.contains(t) && !t.closest("[data-filter-trigger]")) onClose();
    };
    window.addEventListener("keydown", key);
    document.addEventListener("pointerdown", away);
    return () => { window.removeEventListener("keydown", key); document.removeEventListener("pointerdown", away); };
  }, [open, onClose]);
  if (!open) return null;
  const all = f.layers.every((k) => f.kinds[k.kind]);
  const reset = () => { f.setKinds(ALL_KINDS); f.setMinSev(DEFAULT_MIN_SEV); f.setCleared(false); };
  const body = (
    <>
      <div className="fixed inset-0 z-[60] bg-black/30 md:hidden" onClick={onClose} aria-hidden />
      <div ref={panel} role="dialog" aria-label="Map filters" tabIndex={-1}
           className="filter-panel pointer-events-auto fixed inset-x-0 bottom-0 z-[61] max-h-[85dvh] overflow-y-auto rounded-t-2xl border border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl outline-none
                      md:absolute md:z-30 md:inset-x-auto md:bottom-auto md:left-3 md:top-[calc(100%+8px)] md:w-[360px] md:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Filters</h2>
          <div className="flex items-center gap-1">
            <button type="button" onClick={reset} disabled={!changedCount(f)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-raised hover:text-ink disabled:opacity-40">
              <RotateCcw className="h-3 w-3" aria-hidden /> Reset
            </button>
            <button type="button" onClick={onClose} aria-label="Close filters" className="rounded-lg p-1.5 text-muted hover:bg-raised hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <Section title="Severity">
          <Segmented value={f.minSev} onChange={f.setMinSev} label="Minimum severity"
                     options={SEVERITIES.map((s) => ({ value: s.v, label: s.label }))} />
        </Section>
        <Section title="Time">
          <Segmented value={f.cleared ? 1 : 0} onChange={(v) => f.setCleared(v === 1)} label="Time"
                     options={[{ value: 0, label: "Active now" }, { value: 1, label: "Last 24 hours" }]} />
        </Section>
        <Section title="Types" action={!all ? <button type="button" className="text-xs font-medium text-ink hover:underline" onClick={() => f.setKinds(ALL_KINDS)}>Show all</button> : undefined}>
          <ul className="space-y-1">
            {f.layers.map((k) => {
              const on = f.kinds[k.kind];
              const Icon = k.icon;
              return (
                <li key={k.kind} className="group flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-raised/70">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${k.color}26`, color: k.color }}>
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink">{k.label} <span className="font-normal tabular-nums text-faint">{f.counts[k.kind]}</span></span>
                    <span className="block truncate text-[11px] text-faint">{k.source}</span>
                  </span>
                  <button type="button" onClick={() => f.setKinds(Object.fromEntries(f.layers.map((x) => [x.kind, x.kind === k.kind])) as KindState)}
                          className="shrink-0 rounded-lg px-1.5 py-0.5 text-[11px] font-medium text-muted opacity-0 hover:text-ink focus:opacity-100 group-hover:opacity-100 max-md:opacity-100">
                    Only
                  </button>
                  <Switch on={on} label={k.label} onChange={() => {
                    const next = { ...f.kinds, [k.kind]: !on };
                    f.setKinds(f.layers.some((x) => next[x.kind]) ? next : ALL_KINDS);
                  }} />
                </li>
              );
            })}
          </ul>
        </Section>
        <button type="button" onClick={onClose} className="btn-primary mt-1 h-10 w-full justify-center rounded-xl text-sm md:hidden">Show results</button>
      </div>
    </>
  );
  return phone ? createPortal(body, document.body) : body;
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-4">
      <div className="mb-1.5 flex items-center justify-between">
        <h3 className="text-xs font-medium text-muted">{title}</h3>{action}
      </div>
      {children}
    </section>
  );
}

/** Segmented control: one choice, with a highlight that slides to it. */
export function Segmented<V extends number | string>({ value, onChange, options, label }: {
  value: V; onChange: (v: V) => void; options: { value: V; label: string }[]; label: string;
}) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="radiogroup" aria-label={label} className="relative grid rounded-xl bg-raised p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span aria-hidden className="absolute bottom-1 top-1 rounded-lg bg-surface shadow-sm transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `calc((100% - 8px) / ${options.length})`, left: 4, transform: `translateX(${i * 100}%)` }} />
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
                className={clsx("relative h-8 rounded-lg px-1 text-xs font-medium transition-colors", o.value === value ? "text-ink" : "text-muted hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={`Show ${label}`} onClick={onChange}
            className={clsx("relative h-5 w-9 shrink-0 rounded-full transition-colors", on ? "bg-signal" : "bg-line")}>
      <span aria-hidden className={clsx("absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200", on ? "translate-x-[18px]" : "translate-x-0.5")} />
    </button>
  );
}
