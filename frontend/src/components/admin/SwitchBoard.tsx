"use client";

import { useState } from "react";
import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import { FEATURE_GROUPS, featureLabel, parentOf } from "@/lib/features";

/*
 * Every feature switch, in its groups, for one level: the whole site (plain on/off switches), a group or one
 * person (Default / On / Off, where Default follows the level above). A switch whose parent is off shows why.
 */

export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
            className={clsx("tap relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-40", on ? "bg-accent" : "bg-line")}>
      <span className={clsx("absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}

/** Follow the level above, or force on or off at this level. */
export function Tri({ value, inherited, from, onChange, label, disabled }: {
  value: boolean | undefined; inherited: boolean; from: string; onChange: (v: boolean | null) => void; label: string; disabled?: boolean;
}) {
  const opts: [boolean | null, string, string][] = [
    [null, `Default (${inherited ? "on" : "off"})`, `Follow ${from}, which is ${inherited ? "on" : "off"}`],
    [true, "On", "Always on at this level"],
    [false, "Off", "Always off at this level"],
  ];
  const cur = value === undefined ? null : value;
  return (
    <div role="radiogroup" aria-label={label} className="inline-grid shrink-0 grid-cols-3 rounded-md border border-line bg-bg p-0.5 text-xs">
      {opts.map(([v, l, t]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={cur === v} onClick={() => onChange(v)} title={t} disabled={disabled}
                className={clsx("h-7 whitespace-nowrap rounded-[5px] px-2.5 transition-colors disabled:opacity-50",
                  cur === v ? (v === false ? "bg-developing text-white" : v === true ? "bg-accent text-on-accent" : "bg-raised text-ink")
                    : "text-muted hover:text-ink")}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** Values as set at each level; the board works out what each switch comes to. */
export interface Levels { site: Record<string, boolean>; group?: Record<string, boolean>; own?: Record<string, boolean> }

const pick = (l: Levels, k: string, depth: number) =>
  (depth >= 2 ? l.own?.[k] : undefined) ?? (depth >= 1 ? l.group?.[k] : undefined) ?? l.site[k] ?? true;

export function SwitchBoard({ levels, level, from, onChange, disabled, nameFor, openFirst = true }: {
  levels: Levels;
  /** 0: site, 1: group, 2: person. */
  level: 0 | 1 | 2;
  /** For Default: what the level above is called ("the site setting", "their group"). */
  from?: (key: string) => string;
  onChange: (key: string, value: boolean | null) => void;
  disabled?: boolean;
  /** Who the switches are for, for screen readers ("everyone", "Editors"). */
  nameFor: string;
  openFirst?: boolean;
}) {
  const own = level === 0 ? levels.site : level === 1 ? levels.group ?? {} : levels.own ?? {};
  const raw = (k: string) => pick(levels, k, level);
  const result = (k: string): boolean => { const p = parentOf(k); return raw(k) && (!p || result(p)); };
  return (
    <div className="space-y-2">
      {FEATURE_GROUPS.map((g, i) => (
        <Section key={g.id} title={g.title} help={g.help} startOpen={openFirst && i === 0}
                 off={g.items.filter((f) => !result(f.key)).length} total={g.items.length}>
          <ul className="divide-y divide-line">
            {g.items.map((f) => {
              const p = parentOf(f.key);
              const blocked = p && !result(p);
              return (
                <li key={f.key} className={clsx("flex items-center justify-between gap-x-4 gap-y-2 py-2.5", level > 0 && "flex-wrap")}>
                  <div className={clsx("min-w-0", level === 0 && "flex-1")}>
                    <p className={clsx("text-sm", blocked ? "text-faint" : "text-ink")}>{f.label}</p>
                    {(f.help || blocked) && (
                      <p className="text-xs text-faint">{blocked ? `Off because ${featureLabel(p!)} is off` : f.help}</p>
                    )}
                  </div>
                  {level === 0
                    ? <Switch on={own[f.key] !== false} label={`${f.label} for ${nameFor}`} disabled={disabled} onChange={(v) => onChange(f.key, v)} />
                    : <Tri value={own[f.key]} inherited={pick(levels, f.key, level - 1)} from={from?.(f.key) ?? "the level above"}
                           label={`${f.label} for ${nameFor}`} disabled={disabled} onChange={(v) => onChange(f.key, v)} />}
                </li>
              );
            })}
          </ul>
        </Section>
      ))}
    </div>
  );
}

function Section({ title, help, off, total, startOpen, children }: {
  title: string; help: string; off: number; total: number; startOpen: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  return (
    <section className="rounded-lg border border-line bg-surface">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink">{title}</span>
          <span className="block text-xs text-muted">{help}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className={clsx("rounded px-1.5 py-0.5 text-[11px] tabular-nums", off ? "bg-developing/15 text-developing" : "bg-raised text-muted")}>
            {off ? `${off} of ${total} off` : "All on"}
          </span>
          <ChevronDown className={clsx("h-4 w-4 text-faint transition-transform", open && "rotate-180")} aria-hidden />
        </span>
      </button>
      {open && <div className="animate-riseIn border-t border-line px-4">{children}</div>}
    </section>
  );
}
