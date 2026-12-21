"use client";

import Illustration from "@/components/ui/Illustration";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import {
  Building2, Check, ClipboardCopy, CloudSun, ExternalLink, Loader2, Monitor, Newspaper, Plus, RefreshCw, RotateCcw, Settings2, Smartphone,
  TriangleAlert, X, type LucideIcon,
} from "lucide-react";
import Segmented from "@/components/ui/Segmented";
import { useOffices } from "@/lib/officeStore";
import type { Office } from "@/lib/alerts";
import type { Briefing, BriefingLink, BriefingOffice } from "@/lib/types";
import { xAccountsAt, xUrl, type XAccount } from "@/lib/xAccounts";
import { utilitiesAt, type Utility } from "@/lib/utilities";
import {
  briefingHtml, briefingText, defaultDisruptions, safeLink, shortAddress, weatherLines,
  type BriefingDraft, type BriefingItem, type BriefingRow,
} from "@/lib/briefingEmail";
import TimeAgo from "@/components/ui/TimeAgo";
import NearbyIncidents from "./NearbyIncidents";

// ---------------------------------------------------------------- persistence (this browser only)

const DRAFT_KEY = "wnp.briefingDraft.v1";
const TEMPLATE_KEY = "wnp.briefingTemplate.v1";

interface Template { greeting: string; intro: string; signoff: string; references: { label: string; url: string }[] }
const DEFAULT_TEMPLATE: Template = {
  greeting: "Greetings all,",
  intro: "Please see today's weather, local news, and disruptions near our locations.",
  signoff: "",
  references: [{ label: "Canadian Weather - Environment Canada", url: "https://weather.gc.ca/canada_e.html" }],
};
interface Stored { date: string; draft: BriefingDraft; filled: string[]; nationalFilled: boolean }

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
const load = <T,>(key: string): T | null => {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
};
const save = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage full */ } };

const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
const items = (v: unknown): BriefingItem[] => (Array.isArray(v) ? v : []).slice(0, 20).map((i) => ({
  text: str(i?.text, 600), publisher: str(i?.publisher, 120), url: typeof i?.url === "string" ? i.url.slice(0, 2000) : null,
}));
function validTemplate(v: unknown): Template {
  const o = (v && typeof v === "object" ? v : {}) as Partial<Template>;
  return {
    greeting: typeof o.greeting === "string" ? o.greeting.slice(0, 200) : DEFAULT_TEMPLATE.greeting,
    intro: typeof o.intro === "string" ? o.intro.slice(0, 1000) : DEFAULT_TEMPLATE.intro,
    signoff: typeof o.signoff === "string" ? o.signoff.slice(0, 1000) : "",
    references: Array.isArray(o.references)
      ? o.references.slice(0, 10).map((r) => ({ label: str(r?.label, 120), url: str(r?.url, 2000) }))
      : DEFAULT_TEMPLATE.references,
  };
}
function validStored(v: unknown): Stored | null {
  const o = v as Partial<Stored> | null;
  if (!o || typeof o.date !== "string" || !o.draft) return null;
  const d = o.draft as Partial<BriefingDraft>;
  const t = validTemplate(d);
  return {
    date: o.date,
    filled: Array.isArray(o.filled) ? o.filled.filter((x) => typeof x === "string") : [],
    nationalFilled: o.nationalFilled === true,
    draft: {
      ...t,
      rows: (Array.isArray(d.rows) ? d.rows : []).slice(0, 50).map((r) => ({
        officeId: str(r?.officeId, 40), name: str(r?.name, 80), addressLine: str(r?.addressLine, 200),
        weather: str(r?.weather, 500), news: items(r?.news), disruptions: str(r?.disruptions, 2000),
      })),
      national: items(d.national),
    },
  };
}

const freshDraft = (t: Template): Stored => ({ date: today(), filled: [], nationalFilled: false, draft: { ...t, rows: [], national: [] } });
const toItem = (l: BriefingLink): BriefingItem => ({ text: l.title, publisher: l.publisher, url: l.url });

// ---------------------------------------------------------------- data

async function fetchBriefing(offices: Office[]): Promise<Briefing> {
  const res = await fetch("/api/briefing", {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ offices: offices.slice(0, 20).map((o) => ({ id: o.id, name: o.name, city: o.city ?? null, lat: o.lat, lon: o.lon, radiusKm: o.radiusKm })) }),
  });
  if (!res.ok) throw new Error(`Couldn't load today's suggestions (${res.status})`);
  return res.json();
}

function fillRow(row: BriefingRow, b: BriefingOffice): BriefingRow {
  return { ...row, weather: weatherLines(b.weather), news: b.news.slice(0, 1).map(toItem), disruptions: defaultDisruptions(b.weather, b.disruptions) };
}

// ---------------------------------------------------------------- component

const input = "w-full rounded-lg border border-line bg-bg px-2 py-1.5 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none";

export default function BriefingComposer() {
  const { offices, loading: officesLoading, source } = useOffices();
  const [state, setState] = useState<Stored | null>(null);
  const [copied, setCopied] = useState<"html" | "text" | null>(null);
  const [showTemplate, setShowTemplate] = useState(false);
  const [pane, setPane] = useState<"edit" | "preview">("edit");
  const [width, setWidth] = useState<"wide" | "phone">("wide");

  // Load today's draft (or start one from the saved template) after mount, to avoid hydration mismatches.
  useEffect(() => {
    const template = validTemplate(load(TEMPLATE_KEY) ?? DEFAULT_TEMPLATE);
    const stored = validStored(load(DRAFT_KEY));
    setState(stored && stored.date === today() ? stored : freshDraft(template));
  }, []);
  useEffect(() => {
    if (!state) return;
    save(DRAFT_KEY, state);
    const { greeting, intro, signoff, references } = state.draft;
    save(TEMPLATE_KEY, { greeting, intro, signoff, references });
  }, [state]);

  const officeKey = offices.map((o) => `${o.id}:${o.lat}:${o.lon}:${o.radiusKm}:${o.city ?? ""}`).join("|");
  const q = useQuery({
    queryKey: ["briefing", officeKey],
    queryFn: () => fetchBriefing(offices),
    enabled: offices.length > 0,
    staleTime: 5 * 60_000,
  });
  const byOffice = useMemo(() => new Map((q.data?.offices ?? []).map((o) => [o.id, o])), [q.data]);

  // Keep one row per office (in office order) and fill new rows from the suggestions once they arrive.
  useEffect(() => {
    if (!state || officesLoading) return;
    setState((cur) => {
      if (!cur) return cur;
      let changed = false;
      const filled = new Set(cur.filled);
      const rows = offices.map((o) => {
        let row = cur.draft.rows.find((r) => r.officeId === o.id);
        if (!row) { changed = true; row = { officeId: o.id, name: o.name, addressLine: shortAddress(o.address), weather: "", news: [], disruptions: "" }; }
        const b = byOffice.get(o.id);
        if (b && !filled.has(o.id)) { changed = true; filled.add(o.id); row = fillRow(row, b); }
        return row;
      });
      if (rows.length !== cur.draft.rows.length) changed = true;
      let national = cur.draft.national, nationalFilled = cur.nationalFilled;
      if (!nationalFilled && q.data) { changed = true; nationalFilled = true; national = q.data.national.slice(0, 3).map(toItem); }
      return changed ? { ...cur, filled: [...filled], nationalFilled, draft: { ...cur.draft, rows, national } } : cur;
    });
  }, [offices, officesLoading, byOffice, q.data, state === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = useCallback((fn: (d: BriefingDraft) => BriefingDraft) => setState((cur) => (cur ? { ...cur, draft: fn(cur.draft) } : cur)), []);
  const updateRow = (id: string, patch: Partial<BriefingRow>) => update((d) => ({ ...d, rows: d.rows.map((r) => (r.officeId === id ? { ...r, ...patch } : r)) }));

  const html = useMemo(() => (state ? briefingHtml(state.draft) : ""), [state]);
  const text = useMemo(() => (state ? briefingText(state.draft) : ""), [state]);

  const copy = async (kind: "html" | "text") => {
    try {
      if (kind === "html" && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }),
        })]);
      } else {
        await navigator.clipboard.writeText(text);
      }
      setCopied(kind);
      setTimeout(() => setCopied(null), 2500);
    } catch {
      alert("Your browser blocked copying. Select the preview and copy it instead.");
    }
  };

  const startOver = () => {
    if (!confirm("Start today's briefing again from the latest suggestions? Your edits to today's rows will be lost.")) return;
    setState((cur) => (cur ? { ...cur, filled: [], nationalFilled: false, draft: { ...cur.draft, rows: [], national: [] } } : cur));
    q.refetch();
  };

  if (!state) return <div className="flex h-64 items-center justify-center text-muted"><Loader2 className="h-5 w-5 animate-spin" /></div>;

  if (!officesLoading && offices.length === 0) {
    return (
      <div className="hero-panel rise mx-auto max-w-lg rounded-2xl border border-line p-8 text-center">
        <Illustration kind="briefing" className="mx-auto mb-3 w-48" />
        <h2 className="text-lg font-semibold text-ink">Add your locations first</h2>
        <p className="mt-2 text-sm text-muted">The briefing is built around your locations: their weather, local news and nearby disruptions.</p>
        <Link href="/" className="btn-primary mt-4 rounded-lg px-4 py-2">Add locations on the Live Map</Link>
      </div>
    );
  }

  const d = state.draft;
  const ready = d.rows.filter(isReady).length;
  return (
    <div className="space-y-4">
      {/* Toolbar: the date, how far along today's email is, and the copy buttons. */}
      <div className="z-10 -mx-4 border-b border-line bg-bg/95 px-4 py-3 backdrop-blur md:sticky md:top-0 md:mx-0 md:rounded-2xl md:border md:bg-surface/95">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-auto min-w-0">
            <div className="text-sm font-semibold text-ink">
              {new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}
            </div>
            <div className="text-xs text-muted">
              {q.isFetching ? "Gathering weather, news and disruptions…"
                : q.error ? <span className="text-developing">{(q.error as Error).message}</span>
                : q.data ? <>Suggestions from <TimeAgo iso={q.data.generatedAt} />, saved {source === "account" ? "to your account" : "in this browser"}</> : null}
            </div>
          </div>
          <button className="btn press h-9 rounded-full text-xs" onClick={() => q.refetch()} disabled={q.isFetching} title="Fetch the latest weather, news and disruptions">
            <RefreshCw className={clsx("h-3.5 w-3.5", q.isFetching && "animate-spin")} /> Refresh
          </button>
          <button className="btn h-9 rounded-full text-xs" onClick={startOver}><RotateCcw className="h-3.5 w-3.5" /> Start over</button>
          <button className="btn press h-9 rounded-full text-xs" onClick={() => copy("text")}>
            {copied === "text" ? <Check key="ok" className="h-3.5 w-3.5 animate-popIn text-accent" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            {copied === "text" ? "Copied" : "Copy as text"}
          </button>
          <button className={clsx("btn-primary press h-9 rounded-full text-xs transition-colors duration-300", copied === "html" && "bg-emerald-500")} onClick={() => copy("html")}>
            {copied === "html" ? <Check key="ok" className="h-3.5 w-3.5 animate-popIn" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            <span aria-live="polite">{copied === "html" ? "Copied. Paste it into your email" : "Copy email"}</span>
          </button>
        </div>
        {d.rows.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex min-w-[160px] flex-1 items-center gap-2 text-xs text-muted">
              <span className="shrink-0 tabular-nums">{ready} of {d.rows.length} ready</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised" aria-hidden>
                <span className="block h-full rounded-full bg-emerald-500 transition-[width] duration-500 ease-out" style={{ width: `${(ready / d.rows.length) * 100}%` }} />
              </span>
            </div>
            {d.rows.length > 1 && (
              <nav aria-label="Jump to a location" className="scrollbar-none flex max-w-full gap-1.5 overflow-x-auto">
                {d.rows.map((r) => (
                  <a key={r.officeId} href={`#loc-${r.officeId}`} onClick={() => setPane("edit")}
                     className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-bg px-2.5 py-1 text-[11px] text-muted hover:border-faint hover:text-ink">
                    <span aria-hidden className={clsx("h-1.5 w-1.5 rounded-full", isReady(r) ? "bg-emerald-500" : "bg-developing")} />
                    {r.name || "Untitled"}
                  </a>
                ))}
              </nav>
            )}
          </div>
        )}
      </div>

      {/* Phones and tablets: one pane at a time. */}
      <div className="xl:hidden">
        <Segmented label="Show" value={pane} onChange={setPane} options={[{ value: "edit", label: "Edit" }, { value: "preview", label: "Preview" }]} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Editor */}
        <div className={clsx("min-w-0 space-y-4", pane !== "edit" && "max-xl:hidden")}>
          <section className="rounded-2xl border border-line bg-surface">
            <button className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-ink" onClick={() => setShowTemplate(!showTemplate)}>
              <Settings2 className="h-4 w-4 text-accent" aria-hidden /> Greeting, intro and reference links
              <span className="ml-auto text-xs text-faint">{showTemplate ? "Hide" : "Edit"}</span>
            </button>
            {showTemplate && (
              <div className="space-y-3 border-t border-line px-4 py-3">
                <Field label="Greeting"><input className={input} value={d.greeting} maxLength={200} onChange={(e) => update((x) => ({ ...x, greeting: e.target.value }))} /></Field>
                <Field label="Intro"><textarea className={input} rows={2} value={d.intro} maxLength={1000} onChange={(e) => update((x) => ({ ...x, intro: e.target.value }))} /></Field>
                <Field label="Reference links">
                  <div className="space-y-2">
                    {d.references.map((r, i) => (
                      <div key={i} className="flex gap-2">
                        <input className={input} placeholder="Label" value={r.label} maxLength={120}
                               onChange={(e) => update((x) => ({ ...x, references: x.references.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)) }))} />
                        <input className={clsx(input, r.url && !safeLink(r.url) && "border-developing")} placeholder="https://…" value={r.url} maxLength={2000}
                               onChange={(e) => update((x) => ({ ...x, references: x.references.map((y, j) => (j === i ? { ...y, url: e.target.value } : y)) }))} />
                        <IconButton label="Remove link" onClick={() => update((x) => ({ ...x, references: x.references.filter((_, j) => j !== i) }))}><X className="h-3.5 w-3.5" /></IconButton>
                      </div>
                    ))}
                    {d.references.length < 10 && (
                      <button className="inline-flex items-center gap-1 text-xs text-accent" onClick={() => update((x) => ({ ...x, references: [...x.references, { label: "", url: "" }] }))}>
                        <Plus className="h-3.5 w-3.5" /> Add link
                      </button>
                    )}
                  </div>
                </Field>
                <Field label="Sign-off (optional)"><textarea className={input} rows={2} value={d.signoff} maxLength={1000} onChange={(e) => update((x) => ({ ...x, signoff: e.target.value }))} /></Field>
                <p className="text-[11px] text-faint">These are remembered in this browser for tomorrow&apos;s briefing.</p>
              </div>
            )}
          </section>

          {d.rows.map((row) => (
            <OfficeEditor key={row.officeId} row={row} data={byOffice.get(row.officeId)} office={offices.find((x) => x.id === row.officeId)} roadSources={q.data?.roadSources ?? []}
                          xAccounts={(() => { const o = offices.find((x) => x.id === row.officeId); return o ? xAccountsAt(o.lat, o.lon) : []; })()}
                          utilities={(() => { const o = offices.find((x) => x.id === row.officeId); return o ? utilitiesAt(o.lat, o.lon) : []; })()} loading={q.isFetching && !byOffice.has(row.officeId)}
                          onChange={(p) => updateRow(row.officeId, p)}
                          onReset={() => { const b = byOffice.get(row.officeId); if (b) updateRow(row.officeId, fillRow(row, b)); }} />
          ))}

          <section className="rise rounded-2xl border border-line bg-surface p-4 md:p-5">
            <h2 className="mb-3 flex items-center gap-2.5 text-sm font-semibold text-ink">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/10 text-accent"><Newspaper className="h-4 w-4" aria-hidden /></span>
              National news
            </h2>
            <ItemsEditor items={d.national} onChange={(national) => update((x) => ({ ...x, national }))}
                         suggestions={q.data?.national ?? []} placeholder="Topic: what happened." emptyHint="No national stories picked." />
          </section>
        </div>

        {/* Preview */}
        <div className={clsx("min-w-0 xl:sticky xl:top-20 xl:self-start", pane !== "preview" && "max-xl:hidden")}>
          <div className="rounded-2xl border border-line bg-raised/60 p-3">
            <div className="mb-3 flex items-center justify-between gap-3 px-1">
              <div>
                <p className="text-sm font-semibold text-ink">Preview</p>
                <p className="text-xs text-muted">What pastes into your email</p>
              </div>
              <div className="w-44">
                <Segmented label="Preview width" value={width} onChange={setWidth}
                           options={[{ value: "wide", label: "Desktop" }, { value: "phone", label: "Phone" }]} />
              </div>
            </div>
            <div className={clsx("mx-auto overflow-hidden rounded-xl border border-line bg-white shadow-sm transition-[max-width] duration-300 ease-out",
              width === "phone" ? "max-w-[390px]" : "max-w-full")}>
              <div className="flex items-center gap-2 border-b border-black/10 px-4 py-2.5 text-xs text-neutral-500">
                {width === "phone" ? <Smartphone className="h-3.5 w-3.5" aria-hidden /> : <Monitor className="h-3.5 w-3.5" aria-hidden />}
                <span className="truncate">Daily briefing, {new Date().toLocaleDateString("en-CA", { month: "long", day: "numeric" })}</span>
              </div>
              <iframe title="Email preview" sandbox="" srcDoc={`<!doctype html><meta charset="utf-8"><body style="margin:16px;background:#fff">${html}</body>`}
                      className="h-[68vh] w-full bg-white" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const isReady = (r: BriefingRow) => !!r.weather.trim() && !!r.disruptions.trim();

function Field({ label, color, icon: Icon, children }: { label: string; color?: string; icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-2 text-xs font-medium text-muted">
        {Icon && color && (
          <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full" style={{ background: `${color}22`, color }}>
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
        {label}
      </span>
      {children}
    </label>
  );
}
function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={onClick} className="shrink-0 rounded-md p-2 text-faint hover:bg-raised hover:text-ink">{children}</button>;
}

function OfficeEditor({ row, data, office, roadSources, xAccounts, utilities, loading, onChange, onReset }: {
  row: BriefingRow; data: BriefingOffice | undefined; office: Office | undefined; roadSources: string[]; xAccounts: XAccount[]; utilities: Utility[]; loading: boolean; onChange: (p: Partial<BriefingRow>) => void; onReset: () => void;
}) {
  const w = data?.weather;
  const chips = useMemo(() => {
    const out: string[] = [];
    if (w?.forecastSummary) out.push(`${w.forecastSummary.replace(/\.$/, "")} forecast today.`);
    for (const x of data?.disruptions ?? []) out.push(`${x.text.replace(/\.$/, "")}.`);
    out.push("No major closures reported.");
    return [...new Set(out)];
  }, [w, data]);
  const append = (s: string) => onChange({ disruptions: row.disruptions.trim() ? `${row.disruptions.trim()} ${s}` : s });

  return (
    <section id={`loc-${row.officeId}`} className="rise scroll-mt-40 rounded-2xl border border-line bg-surface p-4 md:p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
          <Building2 className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <input className="w-full rounded-md border border-transparent bg-transparent px-1 py-0.5 font-display text-lg font-semibold text-ink hover:border-line focus:border-accent/60 focus:outline-none"
                 value={row.name} maxLength={80} aria-label="Location name" onChange={(e) => onChange({ name: e.target.value })} />
          <input className="w-full rounded-md border border-transparent bg-transparent px-1 py-0.5 text-xs text-muted placeholder:text-faint hover:border-line focus:border-accent/60 focus:outline-none"
                 value={row.addressLine} maxLength={200} placeholder="Street address" aria-label="Address line" onChange={(e) => onChange({ addressLine: e.target.value })} />
        </div>
        <span className={clsx("mt-1 shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
          loading ? "bg-raised text-faint" : isReady(row) ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-developing/15 text-developing")}>
          {loading ? "Loading" : isReady(row) ? "Ready" : !row.weather.trim() ? "Needs weather" : "Needs disruptions"}
        </span>
        {data && <IconButton label="Refill this location from the latest suggestions" onClick={onReset}><RotateCcw className="h-3.5 w-3.5" /></IconButton>}
      </div>
      {w && (w.temperatureC != null || w.condition) && (
        <div className="mb-4 flex items-center gap-3 rounded-xl bg-sky-500/10 px-3 py-2.5">
          <CloudSun className="h-7 w-7 shrink-0 text-sky-500" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm text-ink">
              {w.temperatureC != null && <span className="mr-2 font-display text-2xl font-semibold leading-none">{Math.round(w.temperatureC)}°</span>}
              {w.condition}
            </p>
            {(w.windKmh != null || w.forecastSummary) && (
              <p className="truncate text-[11px] text-muted">
                {w.windKmh != null && `Wind ${w.windDir ?? ""} ${w.windKmh} km/h${w.gustKmh ? `, gusts ${w.gustKmh}` : ""}`.trim()}
                {w.windKmh != null && w.forecastSummary && ". "}{w.forecastSummary}
              </p>
            )}
          </div>
          {w.warnings.length > 0 && <span className="ml-auto shrink-0 rounded-full bg-breaking/15 px-2 py-0.5 text-[11px] font-medium text-breaking">{w.warnings.length} warning{w.warnings.length === 1 ? "" : "s"}</span>}
        </div>
      )}

      <div className="space-y-4">
        <Field label="Weather" color="#0ea5e9" icon={CloudSun}>
          <textarea className={input} rows={2} value={row.weather} maxLength={500} placeholder={loading ? "Loading…" : "e.g. 0°C, Cloudy\nNW 17 km/h"}
                    onChange={(e) => onChange({ weather: e.target.value })} />
          {w && (
            <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-faint">
              <CloudSun className="h-3 w-3" aria-hidden /> Environment Canada · {w.place}{w.station ? ` · observed at ${w.station}` : ""}
              {w.observedAt && <> · <TimeAgo iso={w.observedAt} /></>}
              {w.url && <a href={w.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-0.5 text-accent">forecast <ExternalLink className="h-2.5 w-2.5" /></a>}
            </span>
          )}
          {w?.forecastText && <span className="mt-1 block text-[11px] leading-relaxed text-muted">{w.forecastPeriod ?? "Forecast"}: {w.forecastText}</span>}
          {data && !w && <span className="mt-1 block text-[11px] text-developing">Weather isn&apos;t available for this spot right now.</span>}
        </Field>

        <Field label="Local news" color="#8b5cf6" icon={Newspaper}>
          <ItemsEditor items={row.news} onChange={(news) => onChange({ news })} suggestions={data?.news ?? []} loading={loading}
                       placeholder="What happened, in one line." emptyHint="Nothing picked — the email will say “No notable local news.”" />
        </Field>

        <Field label="Disruptions" color="#f97316" icon={TriangleAlert}>
          <textarea className={input} rows={2} value={row.disruptions} maxLength={2000} placeholder="e.g. Possible flurries. No major closures reported."
                    onChange={(e) => onChange({ disruptions: e.target.value })} />
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <button key={c} type="button" onClick={() => append(c)}
                      className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-line px-2.5 py-0.5 text-[11px] text-muted hover:border-accent/50 hover:text-ink">
                <Plus className="h-3 w-3 shrink-0" /> <span className="truncate">{c}</span>
              </button>
            ))}
          </span>
          {xAccounts.length > 0 && (
            <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-faint">
              Check for incidents on X:
              {xAccounts.map((a) => (
                <a key={a.handle} href={xUrl(a.handle)} target="_blank" rel="noopener noreferrer nofollow" title={a.name}
                   className="font-medium text-muted hover:text-accent">@{a.handle}</a>
              ))}
            </span>
          )}
          {utilities.length > 0 && (
            <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-faint">
              Check power outages:
              {utilities.map((u) => (
                <a key={u.name} href={u.url} target="_blank" rel="noopener noreferrer nofollow"
                   className="font-medium text-muted hover:text-accent">{u.name}</a>
              ))}
            </span>
          )}
          {data && data.disruptions.length === 0 && (
            <span className="mt-1 block text-[11px] leading-snug text-faint">
              <TriangleAlert className="mr-1 inline h-3 w-3 align-[-2px]" aria-hidden />No incidents in our feeds near this location.{" "}
              {roadSources.length ? `Road closures come from ${roadSources.join(", ")}.` : "No road closure feed is reporting right now."}
              {" "}For other areas, check the local 511 site.
            </span>
          )}
          {office && <NearbyIncidents office={office} disruptions={row.disruptions} onAdd={append} />}
        </Field>
      </div>
    </section>
  );
}

function ItemsEditor({ items, onChange, suggestions, loading, placeholder, emptyHint }: {
  items: BriefingItem[]; onChange: (v: BriefingItem[]) => void; suggestions: BriefingLink[]; loading?: boolean; placeholder: string; emptyHint: string;
}) {
  const picked = new Set(items.map((i) => i.url));
  const rest = suggestions.filter((s) => !picked.has(s.url));
  const [showAll, setShowAll] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const set = (i: number, p: Partial<BriefingItem>) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x)));

  return (
    <div className="space-y-2" ref={listRef}>
      {items.length === 0 && <p className="text-xs text-faint">{emptyHint}</p>}
      {items.map((it, i) => (
        <div key={i} className="rounded-xl border border-line bg-bg p-2">
          <div className="flex gap-2">
            <textarea className={clsx(input, "resize-y border-transparent bg-transparent px-1")} rows={2} value={it.text} maxLength={600} placeholder={placeholder}
                      aria-label="Summary line" onChange={(e) => set(i, { text: e.target.value })} />
            <IconButton label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}><X className="h-3.5 w-3.5" /></IconButton>
          </div>
          <div className="mt-1 flex gap-2 px-1">
            <input className="w-32 shrink-0 bg-transparent text-[11px] text-muted placeholder:text-faint focus:outline-none" value={it.publisher} maxLength={120}
                   placeholder="Publisher" aria-label="Publisher" onChange={(e) => set(i, { publisher: e.target.value })} />
            <input className={clsx("min-w-0 flex-1 bg-transparent text-[11px] text-faint placeholder:text-faint focus:outline-none", it.url && !safeLink(it.url) && "text-developing")}
                   value={it.url ?? ""} maxLength={2000} placeholder="https://link (optional)" aria-label="Link" onChange={(e) => set(i, { url: e.target.value || null })} />
          </div>
        </div>
      ))}
      <button type="button" className="inline-flex items-center gap-1 text-xs text-accent" onClick={() => onChange([...items, { text: "", publisher: "", url: null }])}>
        <Plus className="h-3.5 w-3.5" /> Write your own
      </button>

      {(rest.length > 0 || loading) && (
        <div className="rounded-xl border border-dashed border-line p-2">
          <div className="mb-1 px-1 text-[11px] font-medium text-faint">Suggestions</div>
          {loading && !rest.length && <p className="px-1 text-xs text-faint"><Loader2 className="mr-1 inline h-3 w-3 animate-spin" />Looking for stories…</p>}
          <ul className="space-y-0.5">
            {(showAll ? rest : rest.slice(0, 4)).map((s) => (
              <li key={s.url} className="flex items-start gap-1">
                <button type="button" onClick={() => onChange([...items, { text: s.title, publisher: s.publisher, url: s.url }])}
                        className="flex min-w-0 flex-1 items-start gap-1.5 rounded px-1 py-1 text-left text-xs text-muted hover:bg-raised hover:text-ink">
                  <Plus className="mt-0.5 h-3 w-3 shrink-0 text-accent" aria-hidden />
                  <span className="min-w-0">{s.title} <span className="text-faint">· {s.publisher} · <TimeAgo iso={s.publishedAt} /></span></span>
                </button>
                <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" aria-label="Open story" className="shrink-0 p-1.5 text-faint hover:text-accent">
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            ))}
          </ul>
          {rest.length > 4 && (
            <button type="button" className="mt-1 px-1 text-[11px] text-accent" onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show fewer" : `Show ${rest.length - 4} more`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
