"use client";

import { useState } from "react";
import clsx from "clsx";
import { Building2, Crosshair, Loader2, MapPin, Search, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import type { GeocodeResult } from "@/lib/types";
import { newOfficeId, useOffices } from "@/lib/officeStore";
import type { Office } from "@/lib/alerts";

export interface PendingOffice { lat: number; lon: number; label: string | null }

const RADII = [0.5, 1, 2, 5, 10, 25, 50];

function RadiusSelect({ value, onChange, id }: { value: number; onChange: (v: number) => void; id?: string }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}
            className="h-8 rounded-md border border-line bg-surface px-2 text-xs text-ink focus:border-accent/60 focus:outline-none">
      {RADII.map((r) => <option key={r} value={r}>{r < 1 ? `${r * 1000} m` : `${r} km`}</option>)}
    </select>
  );
}

export default function OfficesPanel({ pending, setPending, pickMode, setPickMode, onFocusOffice, alertCounts }: {
  pending: PendingOffice | null;
  setPending: (p: PendingOffice | null) => void;
  pickMode: boolean;
  setPickMode: (v: boolean) => void;
  onFocusOffice: (o: Office) => void;
  alertCounts: Map<string, number>;
}) {
  const { offices, add, update, remove } = useOffices();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<GeocodeResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [radius, setRadius] = useState(2);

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

  const save = () => {
    if (!pending) return;
    const office: Office = {
      id: newOfficeId(), name: name.trim().slice(0, 80) || `Office ${offices.length + 1}`,
      address: pending.label, lat: pending.lat, lon: pending.lon, radiusKm: radius,
    };
    add(office);
    setPending(null); setName(""); setQ(""); setResults(null); setPickMode(false);
    onFocusOffice(office);
  };

  return (
    <div className="space-y-4">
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
                <button onClick={() => { setPending({ lat: r.lat, lon: r.lon, label: r.label }); setResults(null); }}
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
            <div className="flex gap-2">
              <button onClick={save} className="btn-primary h-8 text-xs">Save office</button>
              <button onClick={() => setPending(null)} className="btn h-8 text-xs"><X className="h-3.5 w-3.5" /> Cancel</button>
            </div>
          </div>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-faint">
          Offices are saved only in this browser and alerts are worked out on this device. Typed addresses are looked up through OpenStreetMap.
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
                <button className="min-w-0 flex-1 text-left" onClick={() => onFocusOffice(o)}>
                  <div className="truncate text-sm font-medium text-ink hover:text-accent">{o.name}</div>
                  {o.address && <div className="truncate text-[11px] text-faint">{o.address}</div>}
                </button>
                <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[11px]",
                  (alertCounts.get(o.id) ?? 0) > 0 ? "bg-developing/15 text-developing" : "bg-raised text-faint")}>
                  {alertCounts.get(o.id) ?? 0} alert{(alertCounts.get(o.id) ?? 0) === 1 ? "" : "s"}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-muted">
                  Radius <RadiusSelect value={o.radiusKm} onChange={(v) => update(o.id, { radiusKm: v })} />
                </label>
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
