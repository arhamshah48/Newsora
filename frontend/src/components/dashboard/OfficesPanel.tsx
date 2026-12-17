"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { Building2, ChevronRight, Crosshair, Loader2, LogIn, LogOut, MapPin, Search, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import { api } from "@/lib/api";
import type { GeocodeResult } from "@/lib/types";
import { newOfficeId, useAuth, useOffices } from "@/lib/officeStore";
import type { Office } from "@/lib/alerts";

export interface PendingOffice { lat: number; lon: number; label: string | null; city?: string | null }

const RADII = [0.5, 1, 2, 5, 10, 25, 50];

function RadiusSelect({ value, onChange, id }: { value: number; onChange: (v: number) => void; id?: string }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}
            className="h-8 rounded-md border border-line bg-surface px-2 text-xs text-ink focus:border-accent/60 focus:outline-none">
      {RADII.map((r) => <option key={r} value={r}>{r < 1 ? `${r * 1000} m` : `${r} km`}</option>)}
    </select>
  );
}

export default function OfficesPanel({ pending, setPending, pickMode, setPickMode, onFocusOffice, onOpenOffice, alertCounts }: {
  pending: PendingOffice | null;
  setPending: (p: PendingOffice | null) => void;
  pickMode: boolean;
  setPickMode: (v: boolean) => void;
  onFocusOffice: (o: Office) => void;
  onOpenOffice: (o: Office) => void;
  alertCounts: Map<string, number>;
}) {
  const { offices, add, update, remove, source, importLocal, localCount } = useOffices();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<GeocodeResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [radius, setRadius] = useState(2);
  const [city, setCity] = useState("");
  const [saving, setSaving] = useState(false);

  const search = async () => {
    if (q.trim().length < 3) return;
    setSearching(true); setError(null); setResults(null);
    try {
      const r = await api.geocode(q.trim());
      setResults(r.results);
      if (!r.results.length) setError("No match. Try a fuller address, or pick the spot on the map.");
    } catch {
      setError("Address lookup isn't available right now. Pick the spot on the map instead.");
    } finally { setSearching(false); }
  };

  useEffect(() => { setCity(pending?.city ?? ""); }, [pending]);
  const choose = (p: PendingOffice) => setPending(p);

  const save = async () => {
    if (!pending) return;
    const office: Office = {
      id: newOfficeId(), name: name.trim().slice(0, 80) || `Office ${offices.length + 1}`,
      address: pending.label, city: city.trim().slice(0, 80) || null, lat: pending.lat, lon: pending.lon, radiusKm: radius,
    };
    setSaving(true); setError(null);
    try {
      const saved = await add(office);
      setPending(null); setName(""); setCity(""); setQ(""); setResults(null); setPickMode(false);
      onFocusOffice(saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the office");
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <AdminBox localCount={localCount} source={source} importLocal={importLocal} />
      <section className="rounded-md border border-line bg-surface p-3">
        <h3 className="mb-2 text-sm font-semibold text-ink">Add an office</h3>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); search(); }}>
          <label className="relative flex-1">
            <span className="sr-only">Office address</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} placeholder="Street address or place"
                   className="h-8 w-full rounded-md border border-line bg-bg pl-8 pr-2 text-xs text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
          </label>
          <button type="submit" className="btn h-8 px-2.5 text-xs" disabled={searching || q.trim().length < 3}>
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Find"}
          </button>
        </form>
        <button onClick={() => { setPickMode(!pickMode); setResults(null); }}
                className={clsx("mt-2 inline-flex items-center gap-1.5 text-xs", pickMode ? "text-accent" : "text-muted hover:text-ink")}>
          <Crosshair className="h-3.5 w-3.5" /> {pickMode ? "Click the map to place the office… (cancel)" : "Or pick the spot on the map"}
        </button>
        {error && <p className="mt-2 text-xs text-developing">{error}</p>}
        {results && results.length > 0 && (
          <ul className="mt-2 max-h-44 space-y-1 overflow-y-auto">
            {results.map((r) => (
              <li key={`${r.lat},${r.lon}`}>
                <button onClick={() => { choose({ lat: r.lat, lon: r.lon, label: r.label, city: r.city ?? null }); setResults(null); }}
                        className="w-full rounded px-2 py-1.5 text-left text-xs text-muted hover:bg-raised hover:text-ink">
                  <MapPin className="mr-1 inline h-3 w-3" />{r.label}
                </button>
              </li>
            ))}
          </ul>
        )}
        {pending && (
          <div className="mt-3 space-y-2 border-t border-line pt-3">
            <p className="text-xs text-muted">{pending.label ?? `Map point ${pending.lat.toFixed(4)}, ${pending.lon.toFixed(4)}`}</p>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="office-name">Office name</label>
              <input id="office-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Name, e.g. Head office"
                     className="h-8 flex-1 rounded-md border border-line bg-bg px-2 text-xs text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
              <label className="sr-only" htmlFor="office-radius">Alert radius</label>
              <RadiusSelect id="office-radius" value={radius} onChange={setRadius} />
            </div>
            <label className="flex items-center gap-2 text-xs text-muted">
              <span className="shrink-0">Town for local news</span>
              <input value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} placeholder="e.g. Mississauga"
                     className="h-8 min-w-0 flex-1 rounded-md border border-line bg-bg px-2 text-xs text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
            </label>
            <div className="flex gap-2">
              <button onClick={save} disabled={saving} className="btn-primary h-8 text-xs">
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save office
              </button>
              <button onClick={() => setPending(null)} className="btn h-8 text-xs"><X className="h-3.5 w-3.5" /> Cancel</button>
            </div>
          </div>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-faint">
          {source === "account"
            ? "Offices are saved to the admin account, so they appear in any browser where you sign in. Typed addresses are looked up through OpenStreetMap."
            : "Offices are saved only in this browser and alerts are worked out on this device. Typed addresses are looked up through OpenStreetMap."}
        </p>
      </section>

      {offices.length === 0 ? (
        <p className="px-1 text-xs text-muted">No offices yet. Add one to get alerts for incidents nearby.</p>
      ) : (
        <ul className="space-y-2">
          {offices.map((o) => (
            <li key={o.id} className="rounded-md border border-line bg-surface p-3">
              <div className="flex items-start gap-2">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                <button className="group min-w-0 flex-1 text-left" onClick={() => onOpenOffice(o)} title={`See everything near ${o.name}`}>
                  <div className="truncate text-sm font-medium text-ink group-hover:text-accent">{o.name}</div>
                  {o.address && <div className="truncate text-[11px] text-faint">{o.address}</div>}
                  <div className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] text-accent">Incidents nearby <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden /></div>
                </button>
                <button onClick={() => onOpenOffice(o)} className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[11px]",
                  (alertCounts.get(o.id) ?? 0) > 0 ? "bg-developing/15 text-developing" : "bg-raised text-faint")}>
                  {alertCounts.get(o.id) ?? 0} alert{(alertCounts.get(o.id) ?? 0) === 1 ? "" : "s"}
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <label className="flex items-center gap-2 text-xs text-muted">
                    Radius <RadiusSelect value={o.radiusKm} onChange={(v) => update(o.id, { radiusKm: v })} />
                  </label>
                  <label className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
                    <span className="shrink-0">Town</span>
                    <input key={`${o.id}:${o.city ?? ""}`} defaultValue={o.city ?? ""} maxLength={80} placeholder="for news"
                           onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== (o.city ?? null)) update(o.id, { city: v }); }}
                           className="h-8 w-28 min-w-0 rounded-md border border-line bg-bg px-2 text-xs text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
                  </label>
                </div>
                <button onClick={() => { if (confirm(`Remove ${o.name}?`)) remove(o.id); }}
                        className="rounded p-1.5 text-faint hover:bg-raised hover:text-breaking" aria-label={`Remove ${o.name}`}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Admin sign-in: when signed in, offices are stored on the server instead of in this browser. */
function AdminBox({ localCount, source, importLocal }: { localCount: number; source: "account" | "browser"; importLocal: () => Promise<void> }) {
  const { configured, admin, login, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [importing, setImporting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!configured) return null;

  if (admin) {
    return (
      <section className="rounded-md border border-accent/30 bg-accent/5 p-3 text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-accent" aria-hidden />
          <span className="flex-1 font-medium text-ink">Signed in as admin</span>
          <button onClick={() => logout.mutate()} className="inline-flex items-center gap-1 text-muted hover:text-ink">
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
        {source === "account" && localCount > 0 && (
          <button disabled={importing} className="btn mt-2 h-8 text-xs"
                  onClick={async () => {
                    setImporting(true); setMsg(null);
                    try { await importLocal(); setMsg("Imported."); } catch (e) { setMsg(e instanceof Error ? e.message : "Import failed"); } finally { setImporting(false); }
                  }}>
            {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            Move {localCount} office{localCount === 1 ? "" : "s"} from this browser to the account
          </button>
        )}
        {msg && <p className="mt-2 text-muted">{msg}</p>}
      </section>
    );
  }

  return (
    <section className="rounded-md border border-line bg-surface p-3 text-xs">
      {!open ? (
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-muted hover:text-ink">
          <LogIn className="h-3.5 w-3.5" /> Admin sign-in (save offices to your account)
        </button>
      ) : (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (password) login.mutate(password, { onSuccess: () => setPassword("") }); }}>
          <label className="sr-only" htmlFor="admin-password">Admin password</label>
          <input id="admin-password" type="password" autoComplete="current-password" value={password} maxLength={200}
                 onChange={(e) => setPassword(e.target.value)} placeholder="Admin password" autoFocus
                 className="h-8 min-w-0 flex-1 rounded-md border border-line bg-bg px-2 text-xs text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
          <button type="submit" className="btn-primary h-8 text-xs" disabled={login.isPending || !password}>
            {login.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Sign in"}
          </button>
          <button type="button" className="btn h-8 px-2 text-xs" onClick={() => { setOpen(false); setPassword(""); login.reset(); }} aria-label="Cancel">
            <X className="h-3.5 w-3.5" />
          </button>
        </form>
      )}
      {login.error && <p className="mt-2 text-developing">{login.error.message}</p>}
    </section>
  );
}
