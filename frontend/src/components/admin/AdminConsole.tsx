"use client";

import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ChevronDown, RefreshCw, Search, X } from "lucide-react";
import { ACCESS, FEATURES, SIGNUPS } from "@/lib/features";
import { countryLabel, flag, formatDateTime, timeAgo } from "@/lib/format";

/* ------------------------------------------------------------------ data */

interface Counts { people: number; active24h: number; signups7d: number; events24h: number; failed24h: number }
interface SiteSetting { enabled: boolean; updatedAt: string; updatedBy: string | null }
interface Overview { counts: Counts; site: Record<string, SiteSetting> }
interface Person {
  id: string; email: string | null; createdAt: string; lastSignInAt: string | null; confirmed: boolean; provider: string;
  admin: boolean; countries: string[]; overrides: Record<string, boolean>; lastSeenAt: string | null; events7d: number;
}
interface Event { id: number; at: string; userId: string | null; email: string | null; kind: string; detail: string | null }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`/api/admin/${path}`, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((body as { error?: string }).error ?? "Something went wrong");
  return body as T;
}

/* What each logged event means, and the colour of its dot: blue account, green changes, coral problems, grey pages,
   violet admin. `with` joins the detail to the label when there is one. */
type Tone = "acct" | "change" | "warn" | "page" | "admin";
const KINDS: Record<string, { label: string; with?: string; tone: Tone }> = {
  signin: { label: "signed in", with: "with", tone: "acct" },
  signup: { label: "created an account", with: "with", tone: "acct" },
  signout: { label: "signed out", tone: "acct" },
  signin_failed: { label: "failed to sign in", tone: "warn" },
  password_reset_requested: { label: "asked for a password reset", tone: "warn" },
  password_changed: { label: "changed their password", tone: "acct" },
  account_deleted: { label: "deleted their account", tone: "warn" },
  page: { label: "opened", tone: "page" },
  countries_changed: { label: "now follows", tone: "change" },
  location_saved: { label: "saved a location:", tone: "change" },
  location_changed: { label: "edited a location:", tone: "change" },
  location_removed: { label: "removed a location", tone: "change" },
  locations_imported: { label: "imported", tone: "change" },
  alerts_on: { label: "turned on phone alerts", tone: "change" },
  alerts_off: { label: "turned off phone alerts", tone: "change" },
  admin_site_switch: { label: "switched", tone: "admin" },
  admin_person_switch: { label: "changed", tone: "admin" },
};
const TONE: Record<Tone, string> = { acct: "#2563EB", change: "#16A34A", warn: "#E65127", page: "#94A3B8", admin: "#7C3AED" };
const kindOf = (k: string) => KINDS[k] ?? { label: k.replace(/_/g, " "), tone: "page" as const };

const FILTERS: [string, string][] = [
  ["", "All activity"], ["signin", "Sign-ins"], ["signin_failed", "Failed sign-ins"], ["signup", "New accounts"],
  ["page", "Pages opened"], ["countries_changed", "Country changes"], ["location_saved", "Locations saved"],
  ["password_reset_requested", "Password resets"], ["admin_person_switch", "Admin: accounts"], ["admin_site_switch", "Admin: site switches"],
];

/* ------------------------------------------------------------------ bits */

function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
            className={clsx("relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-40", on ? "bg-accent" : "bg-line")}>
      <span className={clsx("absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}

/** Follow the site-wide switch, or force on or off for this one person. */
function Tri({ value, site, onChange, label }: { value: boolean | undefined; site: boolean; onChange: (v: boolean | null) => void; label: string }) {
  const opts: [boolean | null, string][] = [[null, `Site (${site ? "on" : "off"})`], [true, "On"], [false, "Off"]];
  const cur = value === undefined ? null : value;
  return (
    <div role="radiogroup" aria-label={label} className="inline-grid grid-cols-3 rounded-md border border-line bg-bg p-0.5 text-xs">
      {opts.map(([v, l]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={cur === v} onClick={() => onChange(v)}
                className={clsx("h-7 whitespace-nowrap rounded-[5px] px-2.5 transition-colors",
                  cur === v ? (v === false ? "bg-developing text-white" : "bg-accent text-on-accent") : "text-muted hover:text-ink")}>
          {l}
        </button>
      ))}
    </div>
  );
}

function Stat({ n, label, warn }: { n: number | undefined; label: string; warn?: boolean }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-4 py-3">
      <div className={clsx("text-2xl font-semibold tabular-nums", warn && n ? "text-developing" : "text-ink")}>{n ?? "–"}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ activity */

function ActivityTab({ person, clearPerson }: { person: Person | null; clearPerson: () => void }) {
  const [kind, setKind] = useState("");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 300); return () => clearTimeout(t); }, [text]);
  const params = (before?: number) => new URLSearchParams({ ...(person ? { user: person.id } : {}), kind, q, ...(before ? { before: String(before) } : {}) });
  const feed = useInfiniteQuery({
    queryKey: ["admin", "activity", person?.id ?? "", kind, q],
    queryFn: ({ pageParam }) => call<{ items: Event[]; next: number | null }>(`activity?${params(pageParam ?? undefined)}`),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.next,
    refetchInterval: 30_000,
  });
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
          <span className="sr-only">Search activity</span>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Email, page or detail"
                 className="h-9 w-full rounded-md border border-line bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
        </label>
        <label className="sr-only" htmlFor="kind-filter">Kind of activity</label>
        <select id="kind-filter" value={kind} onChange={(e) => setKind(e.target.value)}
                className="h-9 rounded-md border border-line bg-surface px-2 text-sm text-ink focus:border-accent/60 focus:outline-none">
          {FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button className="btn h-9" onClick={() => feed.refetch()} aria-label="Refresh">
          <RefreshCw className={clsx("h-4 w-4", feed.isFetching && "animate-spin")} />
        </button>
      </div>
      {person && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-3 pr-1 text-sm text-ink">
          Only {person.email}
          <button onClick={clearPerson} className="rounded-full p-1 text-faint hover:bg-raised hover:text-ink" aria-label="Show everyone"><X className="h-3.5 w-3.5" /></button>
        </p>
      )}
      {feed.isError && <p className="mt-4 text-sm text-developing">{(feed.error as Error).message}</p>}
      <ol className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface">
        {feed.isPending && <li className="skeleton h-40" />}
        {!feed.isPending && !items.length && <li className="px-4 py-10 text-center text-sm text-muted">Nothing recorded yet for this filter.</li>}
        {items.map((e) => {
          const k = kindOf(e.kind);
          return (
            <li key={e.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 px-4 py-2.5 sm:grid-cols-[110px_auto_minmax(0,1fr)]">
              <time dateTime={e.at} title={formatDateTime(e.at)} className="hidden text-xs tabular-nums text-faint sm:block sm:pt-0.5">{timeAgo(e.at)}</time>
              <span className="mt-1.5 h-2 w-2 rounded-full" style={{ background: TONE[k.tone] }} aria-hidden />
              <div className="min-w-0 text-sm">
                <span className="font-medium text-ink">{e.email ?? "Someone signed out"}</span>{" "}
                <span className="text-muted">{k.label}{e.detail && "with" in k && k.with ? ` ${k.with}` : ""}</span>
                {e.detail && <span className={clsx("ml-1 break-words", e.kind === "page" ? "font-mono text-[0.8rem] text-ink" : "text-ink")}>{e.detail}</span>}
                <time dateTime={e.at} className="block text-xs text-faint sm:hidden">{timeAgo(e.at)}</time>
              </div>
            </li>
          );
        })}
      </ol>
      {feed.hasNextPage && (
        <div className="mt-4 flex justify-center">
          <button className="btn" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
            {feed.isFetchingNextPage ? "Loading…" : "Show older"}
          </button>
        </div>
      )}
      <p className="mt-4 text-xs text-faint">Activity is kept for 90 days. It refreshes every 30 seconds.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ people */

function PersonRow({ p, site, me, onActivity }: { p: Person; site: Record<string, SiteSetting>; me: string; onActivity: () => void }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const set = useMutation({
    mutationFn: (v: { key: string; enabled: boolean | null }) => call(`people/${p.id}`, { method: "PUT", body: JSON.stringify(v) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  });
  const paused = p.overrides[ACCESS] === false;
  const siteOn = (k: string) => site[k]?.enabled !== false;
  const offCount = FEATURES.filter((f) => (p.overrides[f.key] ?? siteOn(f.key)) === false).length;
  return (
    <li className={clsx(paused && "bg-developing/5")}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
              className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left hover:bg-raised/40">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate font-medium text-ink">{p.email ?? "(no email)"}</span>
            {p.admin && <span className="rounded bg-[#7C3AED]/15 px-1.5 py-0.5 text-[11px] font-medium text-[#7C3AED]">Admin</span>}
            {paused && <span className="rounded bg-developing/15 px-1.5 py-0.5 text-[11px] font-medium text-developing">Paused</span>}
            {!p.confirmed && <span className="rounded bg-raised px-1.5 py-0.5 text-[11px] text-muted">Email not confirmed</span>}
            {p.provider === "google" && <span className="rounded bg-raised px-1.5 py-0.5 text-[11px] text-muted">Google</span>}
            {offCount > 0 && !paused && <span className="rounded bg-raised px-1.5 py-0.5 text-[11px] text-muted">{offCount} off</span>}
          </div>
          <div className="mt-0.5 text-xs text-muted">
            Joined {timeAgo(p.createdAt)} · last active {p.lastSeenAt ? timeAgo(p.lastSeenAt) : p.lastSignInAt ? timeAgo(p.lastSignInAt) : "never"}
            {" · "}{p.events7d} actions this week
            {p.countries.length > 0 && <> · <span title={p.countries.map(countryLabel).join(", ")}>{p.countries.map(flag).join(" ")}</span></>}
          </div>
        </div>
        <ChevronDown className={clsx("h-4 w-4 text-faint transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="animate-riseIn space-y-4 border-t border-line bg-bg/60 px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-ink">Account active</p>
              <p className="text-xs text-muted">{p.admin ? "Admins can't be paused." : "A paused account can sign in but sees only a notice."}</p>
            </div>
            <Switch on={!paused} label="Account active" disabled={p.admin || set.isPending || p.email === me}
                    onChange={(v) => set.mutate({ key: ACCESS, enabled: v ? null : false })} />
          </div>
          <div className="space-y-2.5">
            {FEATURES.map((f) => (
              <div key={f.key} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-ink">{f.label}</p>
                  <p className="text-xs text-faint">{f.help}</p>
                </div>
                <Tri value={p.overrides[f.key]} site={siteOn(f.key)} label={`${f.label} for ${p.email}`}
                     onChange={(v) => set.mutate({ key: f.key, enabled: v })} />
              </div>
            ))}
          </div>
          {set.isError && <p className="text-sm text-developing" role="alert">{(set.error as Error).message}</p>}
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <button className="btn" onClick={onActivity}>See their activity</button>
            {p.countries.length > 0 && <span className="self-center text-xs text-muted">Follows {p.countries.map(countryLabel).join(", ")}</span>}
          </div>
        </div>
      )}
    </li>
  );
}

function PeopleTab({ site, me, onActivity }: { site: Record<string, SiteSetting>; me: string; onActivity: (p: Person) => void }) {
  const q = useQuery({ queryKey: ["admin", "people"], queryFn: () => call<{ people: Person[] }>("people") });
  const [text, setText] = useState("");
  const list = useMemo(() => {
    const t = text.trim().toLowerCase();
    return (q.data?.people ?? []).filter((p) => !t || (p.email ?? "").toLowerCase().includes(t));
  }, [q.data, text]);
  return (
    <div>
      <label className="relative block max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
        <span className="sr-only">Find a person</span>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Find by email"
               className="h-9 w-full rounded-md border border-line bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
      </label>
      {q.isError && <p className="mt-4 text-sm text-developing">{(q.error as Error).message}</p>}
      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
        {q.isPending && <li className="skeleton h-40" />}
        {!q.isPending && !list.length && <li className="px-4 py-10 text-center text-sm text-muted">No one matches.</li>}
        {list.map((p) => <PersonRow key={p.id} p={p} site={site} me={me} onActivity={() => onActivity(p)} />)}
      </ul>
      <p className="mt-4 text-xs text-faint">Changes reach everyone within about 20 seconds. Open a person to switch features for them alone.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ site switches */

function FeaturesTab({ site }: { site: Record<string, SiteSetting> }) {
  const qc = useQueryClient();
  const set = useMutation({
    mutationFn: (v: { key: string; enabled: boolean }) => call("features", { method: "PUT", body: JSON.stringify(v) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  });
  const rows = [
    ...FEATURES.map((f) => ({ key: f.key as string, label: f.label, help: f.help })),
    { key: SIGNUPS, label: "New accounts", help: "Whether new people can create an account (email or Google)" },
  ];
  return (
    <div>
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {rows.map((r) => {
          const s = site[r.key];
          const on = s?.enabled !== false;
          return (
            <li key={r.key} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{r.label}</p>
                <p className="text-xs text-muted">{r.help}</p>
                {s && <p className="mt-0.5 text-[11px] text-faint">Turned {s.enabled ? "on" : "off"} {timeAgo(s.updatedAt)}{s.updatedBy ? ` by ${s.updatedBy}` : ""}</p>}
              </div>
              <Switch on={on} label={`${r.label} for everyone`} disabled={set.isPending} onChange={(v) => set.mutate({ key: r.key, enabled: v })} />
            </li>
          );
        })}
      </ul>
      {set.isError && <p className="mt-3 text-sm text-developing" role="alert">{(set.error as Error).message}</p>}
      <p className="mt-4 text-xs text-faint">These apply to everyone, unless a person has their own setting on the People tab.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

type Tab = "activity" | "people" | "features";

export default function AdminConsole({ me }: { me: string }) {
  const [tab, setTab] = useState<Tab>("activity");
  const [person, setPerson] = useState<Person | null>(null);
  const ov = useQuery({ queryKey: ["admin", "overview"], queryFn: () => call<Overview>("overview"), refetchInterval: 60_000 });
  const c = ov.data?.counts;
  const site = ov.data?.site ?? {};
  const tabs: [Tab, string][] = [["activity", "Activity"], ["people", "People"], ["features", "Features"]];
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="headline text-[2rem]">Admin</h1>
      <p className="mt-1 text-sm text-muted">Signed in as {me}. Only the emails in ADMIN_EMAILS see this page.</p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat n={c?.people} label="People with accounts" />
        <Stat n={c?.active24h} label="Active today" />
        <Stat n={c?.signups7d} label="New this week" />
        <Stat n={c?.events24h} label="Actions today" />
        <Stat n={c?.failed24h} label="Failed sign-ins today" warn />
      </div>

      <div role="tablist" className="mt-8 flex gap-1 border-b border-line">
        {tabs.map(([t, l]) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                  className={clsx("-mb-px border-b-2 px-3 py-2 text-sm transition-colors",
                    tab === t ? "border-signal font-medium text-ink" : "border-transparent text-muted hover:text-ink")}>
            {l}
          </button>
        ))}
      </div>
      <div className="mt-5" key={tab}>
        {tab === "activity" && <ActivityTab person={person} clearPerson={() => setPerson(null)} />}
        {tab === "people" && <PeopleTab site={site} me={me} onActivity={(p) => { setPerson(p); setTab("activity"); }} />}
        {tab === "features" && <FeaturesTab site={site} />}
      </div>
    </div>
  );
}
