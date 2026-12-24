"use client";

import Select from "@/components/ui/Select";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ChevronDown, RefreshCw, Search, X } from "lucide-react";
import { ACCESS, FEATURE_KEYS, SIGNUPS } from "@/lib/features";
import { Switch, SwitchBoard } from "./SwitchBoard";
import GroupsTab from "./GroupsTab";
import LookTab from "./LookTab";
import { call, edit, optimistic, siteValues, type Group, type Overview, type Person, type SiteSetting } from "./shared";
import { countryLabel, flag, formatDateTime, timeAgo } from "@/lib/format";

/* ------------------------------------------------------------------ data */

interface Event { id: number; at: string; userId: string | null; email: string | null; kind: string; detail: string | null }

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
  welcome_sent: { label: "was sent the welcome email", tone: "acct" },
  admin_site_switch: { label: "switched", tone: "admin" },
  admin_person_switch: { label: "changed", tone: "admin" },
  admin_person_group: { label: "changed a group:", tone: "admin" },
  admin_group: { label: "", tone: "admin" },
  admin_group_switch: { label: "changed a group's switch:", tone: "admin" },
  admin_site_look: { label: "", tone: "admin" },
};
const TONE: Record<Tone, string> = { acct: "#2563EB", change: "#16A34A", warn: "#E65127", page: "#94A3B8", admin: "#7C3AED" };
const kindOf = (k: string) => KINDS[k] ?? { label: k.replace(/_/g, " "), tone: "page" as const };

const FILTERS: [string, string][] = [
  ["", "All activity"], ["signin", "Sign-ins"], ["signin_failed", "Failed sign-ins"], ["signup", "New accounts"],
  ["page", "Pages opened"], ["countries_changed", "Country changes"], ["location_saved", "Locations saved"],
  ["password_reset_requested", "Password resets"], ["admin_person_switch", "Admin: accounts"], ["admin_site_switch", "Admin: site switches"],
  ["admin_group", "Admin: groups"], ["admin_group_switch", "Admin: group switches"], ["admin_site_look", "Admin: look and banner"],
];

/* ------------------------------------------------------------------ bits */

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
        <label className="relative min-w-[200px] basis-full sm:basis-auto sm:flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
          <span className="sr-only">Search activity</span>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Email, page or detail"
                 className="h-9 w-full rounded-md border border-line bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
        </label>
        <label className="sr-only" htmlFor="kind-filter">Kind of activity</label>
        <Select id="kind-filter" value={kind} onChange={setKind} className="h-9" options={FILTERS.map(([v, l]) => ({ value: v, label: l }))} />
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

function PersonRow({ p, site, groups, me, onActivity }: { p: Person; site: Record<string, SiteSetting>; groups: Group[]; me: string; onActivity: () => void }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const set = useMutation({
    mutationFn: (v: { key: string; enabled: boolean | null }) => call(`people/${p.id}`, { method: "PUT", body: JSON.stringify(v) }),
    ...optimistic<{ key: string; enabled: boolean | null }>(qc, [
      { key: ["admin", "people"], apply: (d: { people: Person[] }, v) => edit.personOverride(d, p.id, v.key, v.enabled) }]),
  });
  const move = useMutation({
    mutationFn: (group: number | null) => call(`people/${p.id}`, { method: "PUT", body: JSON.stringify({ group }) }),
    ...optimistic<number | null>(qc, [{ key: ["admin", "people"], apply: (d: { people: Person[] }, g) => edit.personGroup(d, p.id, g) }]),
  });
  const paused = p.overrides[ACCESS] === false;
  const group = groups.find((g) => g.id === p.groupId);
  const own = Object.keys(p.overrides).filter((k) => k !== ACCESS && FEATURE_KEYS.includes(k)).length;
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
            {group && <span className="inline-flex items-center gap-1 rounded bg-raised px-1.5 py-0.5 text-[11px] text-ink">
              <span className="h-2 w-2 rounded-full" style={{ background: group.color }} aria-hidden />{group.name}</span>}
            {own > 0 && !paused && <span className="rounded bg-raised px-1.5 py-0.5 text-[11px] text-muted">{own} own setting{own === 1 ? "" : "s"}</span>}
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-ink">Group</p>
              <p className="text-xs text-muted">{groups.length ? "Their group's settings apply unless they have their own." : "Make groups on the Groups tab."}</p>
            </div>
            <Select value={p.groupId ? String(p.groupId) : ""} disabled={!groups.length || move.isPending} label={`Group for ${p.email}`}
                    onChange={(v) => move.mutate(v ? Number(v) : null)} className="h-9 min-w-[180px]"
                    options={[{ value: "", label: "No group" }, ...groups.map((g) => ({ value: String(g.id), label: g.name }))]} />
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-ink">What they can use</p>
            <SwitchBoard level={2} openFirst={false} levels={{ site: siteValues(site), group: group?.features, own: p.overrides }}
                         from={(k) => (group && k in group.features ? `the group ${group.name}` : "the site setting")}
                         nameFor={p.email ?? "this person"} disabled={set.isPending} onChange={(key, enabled) => set.mutate({ key, enabled })} />
          </div>
          {move.isError && <p className="text-sm text-developing" role="alert">{(move.error as Error).message}</p>}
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

function PeopleTab({ site, groups, me, onActivity }: { site: Record<string, SiteSetting>; groups: Group[]; me: string; onActivity: (p: Person) => void }) {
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
        {list.map((p) => <PersonRow key={p.id} p={p} site={site} groups={groups} me={me} onActivity={() => onActivity(p)} />)}
      </ul>
      <p className="mt-4 text-xs text-faint">Changes reach everyone within about 20 seconds. Open a person to put them in a group or switch features for them alone.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ site switches */

function FeaturesTab({ site }: { site: Record<string, SiteSetting> }) {
  const qc = useQueryClient();
  const set = useMutation({
    mutationFn: (v: { key: string; enabled: boolean }) => call("features", { method: "PUT", body: JSON.stringify(v) }),
    ...optimistic<{ key: string; enabled: boolean }>(qc, [
      { key: ["admin", "overview"], apply: (d: Overview, v) => edit.siteSwitch(d, v.key, v.enabled) }]),
  });
  const signups = site[SIGNUPS];
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 rounded-lg border border-line bg-surface px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">New accounts</p>
          <p className="text-xs text-muted">Whether new people can create an account (email or Google)</p>
          {signups && <p className="mt-0.5 text-[11px] text-faint">Turned {signups.enabled ? "on" : "off"} {timeAgo(signups.updatedAt)}{signups.updatedBy ? ` by ${signups.updatedBy}` : ""}</p>}
        </div>
        <Switch on={signups?.enabled !== false} label="New accounts" disabled={set.isPending} onChange={(v) => set.mutate({ key: SIGNUPS, enabled: v })} />
      </div>
      <SwitchBoard level={0} levels={{ site: siteValues(site) }} nameFor="everyone" disabled={set.isPending}
                   onChange={(key, enabled) => set.mutate({ key, enabled: enabled !== false })} />
      {set.isError && <p className="text-sm text-developing" role="alert">{(set.error as Error).message}</p>}
      <p className="text-xs text-faint">These apply to everyone. A group&apos;s settings beat these, and a person&apos;s own settings beat both.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ page */

type Tab = "activity" | "people" | "groups" | "features" | "look";

export default function AdminConsole({ me }: { me: string }) {
  const [tab, setTab] = useState<Tab>("activity");
  // On narrow screens the tab bar scrolls; fade its right edge while more tabs are hidden there.
  const tabBar = useRef<HTMLDivElement>(null);
  const [tabsMore, setTabsMore] = useState(false);
  const fadeTabs = useCallback(() => {
    const el = tabBar.current;
    if (el) setTabsMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);
  useEffect(() => {
    fadeTabs();
    window.addEventListener("resize", fadeTabs);
    return () => window.removeEventListener("resize", fadeTabs);
  }, [fadeTabs]);
  const [person, setPerson] = useState<Person | null>(null);
  const ov = useQuery({ queryKey: ["admin", "overview"], queryFn: () => call<Overview>("overview"), refetchInterval: 60_000 });
  const c = ov.data?.counts;
  const site = ov.data?.site ?? {};
  const groups = ov.data?.groups ?? [];
  const tabs: [Tab, string][] = [["activity", "Activity"], ["people", "People"], ["groups", "Groups"], ["features", "Features"], ["look", "Look & banner"]];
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

      <div role="tablist" ref={tabBar} onScroll={fadeTabs}
           className={clsx("no-scrollbar mt-8 flex gap-1 overflow-x-auto border-b border-line", tabsMore && "[mask-image:linear-gradient(to_right,black_80%,transparent)]")}>
        {tabs.map(([t, l]) => (
          <button key={t} role="tab" aria-selected={tab === t}
                  onClick={(e) => { setTab(t); e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" }); }}
                  className={clsx("-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
                    tab === t ? "border-signal font-medium text-ink" : "border-transparent text-muted hover:text-ink")}>
            {l}
          </button>
        ))}
      </div>
      <div className="mt-5" key={tab}>
        {tab === "activity" && <ActivityTab person={person} clearPerson={() => setPerson(null)} />}
        {tab === "people" && <PeopleTab site={site} groups={groups} me={me} onActivity={(p) => { setPerson(p); setTab("activity"); }} />}
        {tab === "groups" && <GroupsTab groups={groups} site={site} />}
        {tab === "features" && <FeaturesTab site={site} />}
        {tab === "look" && (ov.data ? <LookTab config={ov.data.config} /> : <div className="skeleton h-60 rounded-lg" />)}
      </div>
    </div>
  );
}
