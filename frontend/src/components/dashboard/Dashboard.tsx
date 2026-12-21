"use client";

import dynamic from "next/dynamic";
import Illustration from "@/components/ui/Illustration";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Bell, BellOff, BellRing, Building2, ChevronRight, History, ListFilter, Newspaper, Search } from "lucide-react";
import type { Incident, IncidentKind } from "@/lib/types";
import { distanceKm, officeItems, type Alert, type Office } from "@/lib/alerts";
import { useAlertSettings, useAuth, useOffices } from "@/lib/officeStore";
import { useTheme } from "@/lib/site";
import { useProfile, useScope } from "@/lib/profile";
import { countryList } from "@/lib/format";
import { disablePush, enablePush, pushActive } from "@/lib/push";
import { useFeature } from "@/lib/useFeatures";
import TimeAgo from "@/components/ui/TimeAgo";
import { KINDS, WEATHER_TIERS } from "./kinds";
import CountUp from "@/components/ui/CountUp";
import { IncidentRow, fmtKm } from "./IncidentRow";
import KindFilter, { ALL_KINDS, countKinds, useKinds, type KindState } from "./KindFilter";
import OfficeView from "./OfficeView";
import { useAlerts, useIncidents } from "./useIncidents";
import OfficesPanel, { type PendingOffice } from "./OfficesPanel";
import type { MapFocus } from "./LiveMap";
import MapSearch, { type SearchedPlace } from "./MapSearch";
import { isDarkTheme } from "@/lib/themes";

const LiveMap = dynamic(() => import("./LiveMap"), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full rounded-none" />,
});

type Tab = "alerts" | "incidents" | "offices";

/** Ids that appeared since the previous refresh (never on first load), cleared after a few seconds. */
function useFreshIds(incidents: Incident[]): Set<string> {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!incidents.length) return;
    const ids = new Set(incidents.map((i) => i.id));
    const prev = seen.current;
    seen.current = ids;
    if (!prev) return;
    const added = new Set([...ids].filter((id) => !prev.has(id)));
    if (!added.size) return;
    setFresh(added);
    const t = setTimeout(() => setFresh(new Set()), 6000);
    return () => clearTimeout(t);
  }, [incidents]);
  return fresh;
}

function NotifyToggle() {
  const { settings, update } = useAlertSettings();
  const [denied, setDenied] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const supported = typeof window !== "undefined" && "Notification" in window;
  const on = settings.notify && supported && Notification.permission === "granted";
  const toggle = async () => {
    if (!supported) return;
    if (on) { update({ notify: false }); setNote(null); await disablePush(); return; }
    const p = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (p !== "granted") { setDenied(true); return; }
    update({ notify: true }); setDenied(false);
    const err = await enablePush(settings.notifyMinSeverity);
    setNote(err ?? "Alerts will reach this device even when Newsora is closed.");
  };
  // Notifications were already on before background alerts existed: subscribe quietly (no new permission prompt).
  useEffect(() => {
    if (on && !pushActive()) void enablePush(settings.notifyMinSeverity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  // Keep the server's copy of the minimum severity in step with this setting.
  const minRef = useRef(settings.notifyMinSeverity);
  useEffect(() => {
    if (minRef.current === settings.notifyMinSeverity) return;
    minRef.current = settings.notifyMinSeverity;
    if (on && pushActive()) void enablePush(settings.notifyMinSeverity);
  }, [on, settings.notifyMinSeverity]);
  if (!supported) return null;
  return (
    <>
      <button onClick={toggle} aria-pressed={on} title={on ? "Turn notifications off" : "Notify me about new alerts"}
              className={clsx("press inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors",
                on ? "border-accent/60 bg-accent/10 text-accent" : "border-line bg-surface text-muted hover:text-ink")}>
        {on ? <BellRing className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
        {on ? "Notifying" : "Notify me"}
      </button>
      {denied && <p className="basis-full text-[11px] text-developing">Allow notifications for this site in your browser settings.</p>}
      {note && !denied && <p className="basis-full text-[11px] text-muted">{note}</p>}
    </>
  );
}

/** Panel overview: how many incidents are on the map, and a bar split by type that grows as counts change. */
function Overview({ counts }: { counts: Record<IncidentKind, number> }) {
  const total = KINDS.reduce((n, k) => n + counts[k.kind], 0);
  const [grown, setGrown] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setGrown(true)); return () => cancelAnimationFrame(t); }, []);
  const shown = KINDS.filter((k) => counts[k.kind] > 0);
  return (
    <div className="rise mt-3 rounded-xl border border-line bg-surface p-3">
      <div className="flex items-end gap-2">
        <CountUp value={total} className="font-display text-[1.9rem] font-semibold leading-none tabular-nums text-ink" />
        <span className="pb-0.5 text-xs text-muted">on the map now</span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-signal/10 px-2 py-0.5 text-[11px] font-semibold text-signal">
          <span aria-hidden className="relative flex h-1.5 w-1.5"><span className="absolute inset-0 animate-ping rounded-full bg-signal/70 motion-reduce:hidden" /><span className="relative h-1.5 w-1.5 rounded-full bg-signal" /></span>
          Live
        </span>
      </div>
      {total > 0 && (
        <>
          <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-raised" role="img"
               aria-label={shown.map((k) => `${k.label} ${counts[k.kind]}`).join(", ")}>
            {shown.map((k) => (
              <span key={k.kind} className="h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
                    style={{ width: grown ? `${(counts[k.kind] / total) * 100}%` : "0%", background: k.color }} />
            ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
            {shown.map((k) => (
              <li key={k.kind} className="inline-flex items-center gap-1">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: k.color }} />{k.short}
                <span className="tabular-nums text-faint">{counts[k.kind]}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const selectCls = "h-8 min-w-0 rounded-md border border-line bg-surface px-2 text-xs text-ink focus:border-accent/60 focus:outline-none";

function AlertsTab({ alerts, onOpen, selectedId, goOffices, offices, onOffice, fresh, kinds, setKinds }: {
  alerts: Alert[]; onOpen: (i: Incident) => void; selectedId: string | null; goOffices: () => void;
  offices: Office[]; onOffice: (o: Office) => void; fresh: Set<string>; kinds: KindState; setKinds: (k: KindState) => void;
}) {
  const alertsOn = useFeature("alerts");
  const { settings, update } = useAlertSettings();
  const notifyOn = settings.notify && typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted";
  const counts = useMemo(() => countKinds(alerts, (a) => a.incident.kind), [alerts]);
  const shown = useMemo(() => alerts.filter((a) => kinds[a.incident.kind]), [alerts, kinds]);
  const perOffice = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of shown) m.set(a.office.id, (m.get(a.office.id) ?? 0) + 1);
    return m;
  }, [shown]);
  if (!offices.length) {
    return (
      <div className="rise rounded-xl border border-line bg-surface p-5 text-center">
        <Illustration kind="watch" className="mx-auto w-36" />
        <h3 className="mt-2 text-sm font-semibold text-ink">Watch your locations</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Add a location and a radius. Police calls, weather warnings, road closures and earthquakes that reach it show up here, and can notify you.
        </p>
        <button onClick={goOffices} className="btn-primary mt-4 rounded-lg text-xs">Add a location</button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {/* Settings: what to list, and what to notify about. */}
      <div className="space-y-2 rounded-lg border border-line bg-surface/70 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted">
            <ListFilter className="h-3.5 w-3.5 shrink-0" aria-hidden /><span className="shrink-0">Show</span>
            <select value={settings.minSeverity} onChange={(e) => update({ minSeverity: Number(e.target.value) as 1 | 2 | 3 | 4 })}
                    className={clsx(selectCls, "flex-1")}>
              <option value={1}>Everything</option><option value={2}>Minor and up</option>
              <option value={3}>Moderate and up</option><option value={4}>Severe only</option>
            </select>
          </label>
          {alertsOn && <NotifyToggle />}
        </div>
        {notifyOn && (
          <label className="flex items-center gap-2 text-xs text-muted">
            <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden /><span className="shrink-0">Notify for</span>
            <select value={settings.notifyMinSeverity} onChange={(e) => update({ notifyMinSeverity: Number(e.target.value) as 1 | 2 | 3 | 4 })}
                    className={clsx(selectCls, "flex-1")}>
              <option value={2}>Minor and up</option><option value={3}>Moderate and up</option><option value={4}>Severe only</option>
            </select>
          </label>
        )}
        {notifyOn && <p className="text-[11px] text-faint">Notifications arrive while this site is open in a tab.</p>}
      </div>

      <KindFilter kinds={kinds} setKinds={setKinds} counts={counts} />

      {/* Each location, with its alert count; opens the location view. */}
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="border-b border-line px-3 py-2 text-[11px] font-medium text-faint">Your locations</div>
        <ul className="divide-y divide-line">
          {offices.map((o) => {
            const n = perOffice.get(o.id) ?? 0;
            return (
              <li key={o.id}>
                <button onClick={() => onOffice(o)} title={`See everything near ${o.name}`}
                        className="group flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-raised">
                  <Building2 className="h-4 w-4 shrink-0 text-accent" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-ink">{o.name}</span>
                    {o.address && <span className="block truncate text-[11px] text-faint">{o.address}</span>}
                  </span>
                  <span className={clsx("shrink-0 rounded px-2 py-0.5 text-[11px] font-medium tabular-nums",
                    n ? "bg-developing/15 text-developing" : "bg-raised text-faint")}>
                    {n} alert{n === 1 ? "" : "s"}
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-md border border-line bg-surface p-4 text-center text-xs text-muted">
          <Bell className="mx-auto mb-1.5 h-5 w-5 text-emerald-500" aria-hidden />
          {alerts.length ? "Nothing in these categories near your locations right now." : "All clear. Nothing at this level near your locations right now."}
        </p>
      ) : (
        <ul className="space-y-2">
          {shown.map((a) => (
            <IncidentRow key={a.key} i={a.incident} selected={selectedId === a.incident.id} onClick={() => onOpen(a.incident)} fresh={fresh.has(a.incident.id)}
              extra={<span className="mt-1 inline-flex max-w-full items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-[11px] text-accent">
                <Building2 className="h-3 w-3 shrink-0" aria-hidden />
                <span className="truncate">{a.inside ? `${a.office.name} is inside this alert area` : `${fmtKm(a.distanceKm)} from ${a.office.name}`}</span>
              </span>} />
          ))}
        </ul>
      )}
    </div>
  );
}

function IncidentsTab({ pool, kinds, setKinds, onOpen, selectedId, fresh }: {
  pool: Incident[]; kinds: KindState; setKinds: (k: KindState) => void; onOpen: (i: Incident) => void; selectedId: string | null; fresh: Set<string>;
}) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"recent" | "severity">("recent");
  const counts = useMemo(() => countKinds(pool, (i) => i.kind), [pool]);
  const incidents = useMemo(() => pool.filter((i) => kinds[i.kind]), [pool, kinds]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const f = needle ? incidents.filter((i) => `${i.title} ${i.area ?? ""} ${i.description ?? ""} ${i.publisher}`.toLowerCase().includes(needle)) : incidents;
    const t = (i: Incident) => Date.parse(i.updatedAt ?? i.startsAt ?? i.firstSeen) || 0;
    return [...f].sort((a, b) => (sort === "severity" ? b.severity - a.severity || t(b) - t(a) : t(b) - t(a))).slice(0, 200);
  }, [incidents, q, sort]);
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Filter incidents</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by street, type, area…" maxLength={100}
                 className="h-8 w-full rounded-md border border-line bg-surface pl-8 pr-2 text-xs text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value as "recent" | "severity")} aria-label="Sort"
                className="h-8 rounded-md border border-line bg-surface px-1.5 text-xs text-ink">
          <option value="recent">Newest</option><option value="severity">Most severe</option>
        </select>
      </div>
      <KindFilter kinds={kinds} setKinds={setKinds} counts={counts} />
      {list.length === 0 ? (
        <div className="rise py-4 text-center">
          <Illustration kind="watch" className="mx-auto w-32 opacity-80" />
          <p className="mt-1 text-xs text-muted">Nothing matches these filters.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {list.map((i) => <IncidentRow key={i.id} i={i} selected={selectedId === i.id} onClick={() => onOpen(i)} fresh={fresh.has(i.id)} />)}
        </ul>
      )}
      {incidents.length > 200 && list.length === 200 && <p className="text-center text-[11px] text-faint">Showing 200 of {incidents.length}. Narrow the filters to see more.</p>}
    </div>
  );
}

export default function Dashboard() {
  const theme = isDarkTheme(useTheme().theme) ? "dark" : "light";
  const { signedIn } = useAuth();
  const { offices } = useOffices();
  const locationsOn = useFeature("locations");
  const searchOn = useFeature("address_search");
  const newsOn = useFeature("news");
  const [kinds, setKinds] = useState<KindState>(ALL_KINDS);
  const layerKinds = useKinds();
  const [officeId, setOfficeId] = useState<string | null>(null);
  const [officeRange, setOfficeRange] = useState(25);
  const [mapMinSev, setMapMinSev] = useState(2);
  const [showCleared, setShowCleared] = useState(false);
  const [tab, setTab] = useState<Tab>("alerts");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [pickMode, setPickMode] = useState(false);
  const [pending, setPending] = useState<PendingOffice | null>(null);
  const [fitOffices, setFitOffices] = useState(0);

  const { data, isLoading, isError, dataUpdatedAt } = useIncidents(showCleared ? 24 : 0);
  const alerts = useAlerts();
  // Only incidents in the reader's countries (unless they chose everywhere).
  const scope = useScope();
  const profile = useProfile();
  const all = useMemo(() => {
    const list = data?.incidents ?? [];
    if (!scope.countries) return list;
    const keep = new Set(scope.countries);
    return list.filter((i) => i.country != null && keep.has(i.country));
  }, [data, scope.countries]);
  const outsideCanada = !!scope.countries && !scope.countries.includes("CA");
  const home = useMemo(() => {
    if (!scope.countries || !outsideCanada) return null;
    const places = (profile.data?.places ?? []).filter((p) => scope.countries!.includes(p.iso2));
    if (!places.length) return null;
    const lon = places.reduce((t, p) => t + p.lon, 0) / places.length, lat = places.reduce((t, p) => t + p.lat, 0) / places.length;
    return { center: [lon, lat] as [number, number], zoom: places.length > 1 ? 1.6 : 3.4 };
  }, [scope.countries, outsideCanada, profile.data]);
  const fresh = useFreshIds(all);
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);
  const counts = useMemo(() => {
    const c: Record<IncidentKind, number> = { POLICE: 0, WEATHER: 0, ROAD: 0, POWER: 0, FIRE: 0, DISASTER: 0 };
    for (const i of all) if (i.active && i.severity >= mapMinSev) c[i.kind]++;
    return c;
  }, [all, mapMinSev]);
  const bySeverity = useMemo(() => all.filter((i) => i.severity >= mapMinSev), [all, mapMinSev]);
  const visible = useMemo(() => bySeverity.filter((i) => kinds[i.kind]), [bySeverity, kinds]);
  const alertCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of alerts) m.set(a.office.id, (m.get(a.office.id) ?? 0) + 1);
    return m;
  }, [alerts]);
  const shownAlerts = useMemo(() => alerts.filter((a) => kinds[a.incident.kind]), [alerts, kinds]);
  const office = offices.find((o) => o.id === officeId) ?? null;
  // The office view lists every active incident in range regardless of the map's severity setting,
  // and the map shows exactly that list while the view is open.
  const nearOffice = useMemo(() => (office ? officeItems(office, all, officeRange) : []), [office, all, officeRange]);
  const mapIncidents = useMemo(() => (office ? nearOffice.filter((x) => kinds[x.incident.kind]).map((x) => x.incident) : visible),
    [office, nearOffice, kinds, visible]);
  const [place, setPlace] = useState<SearchedPlace | null>(null);
  // Point and line incidents within 2 km of the searched place, plus alert areas that cover it.
  const placeNearby = useMemo(() => (place ? all.filter((i) => i.active && kinds[i.kind]).filter((i) => {
    const d = distanceKm(place, i);
    return d.inside || d.km <= 2;
  }).length : 0), [place, all, kinds]);

  const open = (i: Incident) => {
    setSelectedId(i.id);
    setFocus({ lat: i.lat, lon: i.lon, zoom: i.kind === "WEATHER" ? 7 : i.kind === "FIRE" ? 10 : 13.5, incidentId: i.id, nonce: Date.now() });
  };
  const focusOffice = (o: Office) => setFocus({ lat: o.lat, lon: o.lon, zoom: 12, nonce: Date.now() });
  const openOffice = (o: Office, rangeKm = officeRange) => {
    setOfficeId(o.id);
    setFocus({ lat: o.lat, lon: o.lon, radiusKm: rangeKm, nonce: Date.now() });
  };
  const changeRange = (km: number) => { setOfficeRange(km); if (office) openOffice(office, km); };
  const pickTab = (t: Tab) => { setTab(t); setOfficeId(null); };
  // Alerts and locations are signed-in features; everyone else sees the incident list only.
  const view: Tab = signedIn && locationsOn ? tab : "incidents";
  // "Open on map" from the daily briefing links here with ?location=<id> (formerly ?office=); open that location's view once offices load.
  const linked = useRef(false);
  useEffect(() => {
    if (linked.current || !offices.length) return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("location") ?? params.get("office");
    if (!id) { linked.current = true; return; }
    const o = offices.find((x) => x.id === id);
    if (!o) return; // the account's locations may still be loading
    linked.current = true;
    openOffice(o);
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offices]);
  const severe = alerts.filter((a) => a.incident.severity === 4).length;
  const tabs = (signedIn && locationsOn
    ? [["alerts", "Alerts", shownAlerts.length], ["incidents", "Incidents", visible.length], ["offices", "Locations", offices.length]]
    : [["incidents", "Incidents", visible.length]]) as [Tab, string, number][];
  // One underline that slides between tabs; re-measured when the counts change the tab widths.
  useLayoutEffect(() => {
    const el = tabRefs.current[view];
    if (el) setIndicator({ left: el.offsetLeft + 8, width: el.offsetWidth - 16 });
  }, [view, signedIn, shownAlerts.length, visible.length, offices.length]);
  const unhealthy = (data?.sources ?? []).filter((s) => !s.healthy);

  return (
    <div className="-mx-4 -mt-5 flex flex-col md:-mx-6 lg:h-[calc(100dvh-5.75rem)] lg:flex-row">
      <h1 className="sr-only">{signedIn ? "Live incident map and location alerts" : "Live incident map"}</h1>
      <div className="relative h-[58vh] min-h-[360px] shrink-0 lg:h-auto lg:min-w-0 lg:flex-1 lg:shrink">
        {scope.ready && <LiveMap key={`${theme}-${home ? home.center.join(",") : "ca"}`} place={place} theme={theme} incidents={mapIncidents} offices={offices} originId={officeId} selectedId={selectedId} onSelect={setSelectedId}
                 onOffice={(id) => { const o = offices.find((x) => x.id === id); if (o) openOffice(o); }}
                 pickMode={signedIn && pickMode} onPick={(lat, lon) => { setPending({ lat, lon, label: null }); setPickMode(false); setTab("offices"); }}
                 focus={focus} fitOffices={fitOffices} home={home} />}
        {kinds.WEATHER && (
          <div className="pointer-events-none absolute bottom-10 left-3 z-10 flex items-center gap-2 rounded-md border border-line/70 bg-surface/90 px-2 py-1 text-[11px] text-muted shadow-sm backdrop-blur"
               aria-label="Weather alert colours">
            {WEATHER_TIERS.map((w) => (
              <span key={w.key} className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm border" style={{ background: `${w.color}55`, borderColor: w.color }} aria-hidden />{w.label}
              </span>
            ))}
          </div>
        )}
        <div className="absolute inset-x-0 top-0 z-10 md:pointer-events-none">
        <div className="relative z-20 bg-surface/95 px-3 pt-2 backdrop-blur md:bg-transparent md:px-3 md:pt-3 md:backdrop-blur-none">
          {searchOn && <MapSearch place={place} nearby={placeNearby} onPlace={setPlace} />}
        </div>
        <div className="relative">
        <div role="toolbar" aria-label="Map filters"
             className="scrollbar-none flex touch-pan-x items-center gap-1.5 overflow-x-auto overscroll-x-contain border-b border-line/70 bg-surface/95 px-3 py-2 pr-8 backdrop-blur md:flex-wrap md:items-start md:overflow-visible md:border-0 md:bg-transparent md:p-3 md:backdrop-blur-none">
          {layerKinds.map((k) => {
            const Icon = k.icon;
            return (
              <button key={k.kind} onClick={() => setKinds((s) => ({ ...s, [k.kind]: !s[k.kind] }))} aria-pressed={kinds[k.kind]}
                      title={`Source: ${k.source}`}
                      style={kinds[k.kind] ? { borderColor: `${k.color}88`, backgroundImage: `linear-gradient(${k.color}26, ${k.color}26)` } : undefined}
                      className={clsx("press pointer-events-auto inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium shadow-sm backdrop-blur transition-colors",
                        kinds[k.kind] ? "bg-surface/90 text-ink" : "border-line/60 bg-surface/60 text-faint line-through")}>
                <Icon className="h-3.5 w-3.5" style={{ color: kinds[k.kind] ? k.color : undefined }} aria-hidden />
                {k.label}<span className="tabular-nums text-faint">{counts[k.kind]}</span>
              </button>
            );
          })}
          <select value={mapMinSev} onChange={(e) => setMapMinSev(Number(e.target.value))} aria-label="Minimum severity on map"
                  className="pointer-events-auto h-[26px] shrink-0 rounded-full border border-line bg-surface/90 px-2 text-xs text-ink backdrop-blur">
            <option value={1}>All levels</option><option value={2}>Minor +</option><option value={3}>Moderate +</option><option value={4}>Severe</option>
          </select>
          <button onClick={() => setShowCleared((v) => !v)} aria-pressed={showCleared}
                  className={clsx("pointer-events-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs backdrop-blur",
                    showCleared ? "border-accent/60 bg-surface/90 text-accent" : "border-line bg-surface/90 text-muted")}>
            <History className="h-3.5 w-3.5" aria-hidden /> Last 24 h
          </button>
          {offices.length > 0 && (
            <button onClick={() => setFitOffices((n) => n + 1)}
                    className="pointer-events-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-line bg-surface/90 px-2.5 py-1 text-xs text-muted backdrop-blur hover:text-ink">
              <Building2 className="h-3.5 w-3.5" aria-hidden /> My locations
            </button>
          )}
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-surface to-transparent md:hidden" />
        </div>
        </div>
        {office && !pickMode && (
          <div className="absolute inset-x-0 bottom-9 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] animate-popIn items-center gap-2 rounded-md border border-accent/50 bg-surface/95 px-3 py-1.5 text-xs text-ink shadow-lg backdrop-blur">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
            <span className="truncate">Within {officeRange} km of {office.name}</span>
            <button className="shrink-0 font-medium text-accent hover:underline" onClick={() => setOfficeId(null)}>Show all</button>
          </div>
        )}
        {pickMode && (
          <div className="absolute inset-x-0 bottom-10 mx-auto w-fit rounded-md border border-accent/50 bg-surface/95 px-4 py-2 text-xs text-ink shadow-lg">
            Click the map where the location is · <button className="text-accent" onClick={() => setPickMode(false)}>Cancel</button>
          </div>
        )}
      </div>

      <aside className="flex min-h-0 flex-col border-line bg-bg lg:w-[400px] lg:border-l" aria-label="Alerts and incidents">
        <div className="border-b border-line px-4 py-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">
              {offices.length ? (alerts.length ? `${alerts.length} alert${alerts.length === 1 ? "" : "s"} near your locations` : "Your locations are clear") : "Live incidents"}
            </h2>
            {dataUpdatedAt > 0 && <span className="text-[11px] text-faint">Checked <TimeAgo iso={new Date(dataUpdatedAt).toISOString()} /></span>}
          </div>
          <p className="mt-0.5 text-xs text-muted">
            {isLoading ? "Loading incidents…" : isError ? "Can't reach the incident service right now." :
              `${all.filter((i) => i.active).length} active incidents ${scope.countries ? `in ${countryList(scope.countries)}` : "across Canada and worldwide hazards"}${severe ? ` · ${severe} severe near you` : ""}`}
          </p>
          {!isLoading && !isError && <Overview counts={counts} />}
          {outsideCanada && (
            <p className="mt-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-[11px] text-muted">
              Police, road, weather, power and wildfire feeds cover Canada only. For your countries the map shows earthquakes and
              disaster alerts. <button type="button" className="text-accent hover:underline" onClick={() => scope.setMine(false)}>Show everywhere</button>
            </p>
          )}
        </div>
        <div role="tablist" className="relative flex border-b border-line px-2">
          {tabs.map(([t, label, n]) => (
            <button key={t} ref={(el) => { tabRefs.current[t] = el; }} role="tab" aria-selected={view === t && !office} onClick={() => pickTab(t)}
                    className={clsx("px-3 py-2.5 text-xs font-medium transition-colors", view === t && !office ? "text-ink" : "text-muted hover:text-ink")}>
              {label}{" "}
              <span key={n} className={clsx("ml-0.5 inline-block tabular-nums animate-popIn", t === "alerts" && n > 0 ? "text-developing" : "text-faint")}>{n}</span>
            </button>
          ))}
          {indicator && <span aria-hidden className="absolute -bottom-px left-0 h-0.5 bg-brand transition-[transform,width] duration-300 ease-out"
                              style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }} />}
        </div>
        <div key={office ? `office:${office.id}` : view} className="flex-1 animate-riseIn overflow-y-auto p-4">
          {office ? (
            <OfficeView office={office} items={nearOffice} rangeKm={officeRange} setRangeKm={changeRange} kinds={kinds} setKinds={setKinds}
                        onOpen={open} onBack={() => setOfficeId(null)} selectedId={selectedId} fresh={fresh} />
          ) : <>
            {view === "alerts" && <AlertsTab alerts={alerts} onOpen={open} selectedId={selectedId} offices={offices} onOffice={(o) => openOffice(o)}
                                            goOffices={() => setTab("offices")} fresh={fresh} kinds={kinds} setKinds={setKinds} />}
            {view === "incidents" && <IncidentsTab pool={bySeverity} kinds={kinds} setKinds={setKinds} onOpen={open} selectedId={selectedId} fresh={fresh} />}
            {view === "offices" && <OfficesPanel pending={pending} setPending={setPending} pickMode={pickMode} setPickMode={setPickMode}
                                                onFocusOffice={focusOffice} onOpenOffice={(o) => openOffice(o)} alertCounts={alertCounts} />}
          </>}
          <div className="mt-6 space-y-3 border-t border-line pt-4">
            {newsOn && <Link href="/news" className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink hover:border-faint">
              <span className="inline-flex items-center gap-2"><Newspaper className="h-4 w-4 text-accent" /> Today&apos;s headlines</span>
              <ChevronRight className="h-4 w-4 text-faint" />
            </Link>}
            <div>
              <p className="mb-1.5 text-[11px] font-medium text-muted">Sources</p>
              <ul className="flex flex-wrap gap-1.5">
                {(data?.sources ?? []).map((src) => (
                  <li key={src.name} title={src.healthy ? "Responding" : "Not responding right now"}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] text-muted">
                    <span aria-hidden className={clsx("h-1.5 w-1.5 rounded-full", src.healthy ? "bg-emerald-500" : "bg-developing")} />
                    {src.name}<span className="sr-only">{src.healthy ? " (responding)" : " (not responding)"}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] leading-relaxed text-faint">
                Police calls are Toronto Police Service&apos;s initial reports, unconfirmed, and cover Toronto only.
                {unhealthy.length > 0 && <span className="text-developing"> An amber dot means that feed isn&apos;t responding right now.</span>}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
