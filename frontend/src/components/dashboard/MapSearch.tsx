"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import { Loader2, MapPin, Search, X } from "lucide-react";
import type { GeocodeResult } from "@/lib/types";

/** A place the reader looked up: the map centres on it and measures incident distances from it. */
export interface SearchedPlace { lat: number; lon: number; label: string; name: string }

/** "123 Main St, Toronto, Ontario, M5V…, Canada" → "123 Main St, Toronto". */
export function shortPlace(label: string): string {
  const parts = label.split(",").map((s) => s.trim()).filter(Boolean);
  return (parts.slice(0, /^\d/.test(parts[0] ?? "") ? 3 : 2).join(", ") || label).replace(/^(\d+), /, "$1 ");
}

/**
 * Address search for the live map. Lookups run only when the reader submits (the address service does not allow
 * search-as-you-type), through the server's cached /api/geocode, limited to Canada and the US.
 */
export default function MapSearch({ place, nearby, onPlace }: {
  place: SearchedPlace | null;
  nearby: number;
  onPlace: (p: SearchedPlace | null) => void;
}) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<GeocodeResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ctl = useRef<AbortController | null>(null);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = q.trim();
    if (text.length < 3) { setError("Type at least 3 characters."); return; }
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setBusy(true); setError(null); setResults(null);
    try {
      const r = await fetch(`/api/geocode?q=${encodeURIComponent(text)}`, { signal: c.signal });
      const body = (await r.json().catch(() => ({}))) as { results?: GeocodeResult[]; error?: string };
      if (!r.ok) throw new Error(r.status === 429 ? "Too many searches. Try again in a minute." : body.error ?? "Address search is unavailable right now.");
      const list = body.results ?? [];
      if (!list.length) setError("No matching address in Canada or the US.");
      else if (list.length === 1) pick(list[0]);
      else setResults(list);
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError((err as Error).message || "Address search is unavailable right now.");
    } finally {
      if (ctl.current === c) setBusy(false);
    }
  };

  const pick = (r: GeocodeResult) => {
    setResults(null); setError(null);
    const name = shortPlace(r.label);
    setQ(name);
    onPlace({ lat: r.lat, lon: r.lon, label: r.label, name });
  };

  const clear = () => { setQ(""); setResults(null); setError(null); onPlace(null); };

  return (
    <div className="pointer-events-auto relative w-full md:w-80">
      <form onSubmit={search} role="search" className="relative">
        <label htmlFor="map-search" className="sr-only">Find an address on the map</label>
        <Search className="pointer-events-none absolute left-2.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
        <input id="map-search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} autoComplete="street-address"
               enterKeyHint="search" placeholder="Find an address or place"
               className="h-9 w-full rounded-md border border-line bg-surface/95 pl-8 pr-16 text-sm text-ink shadow-sm backdrop-blur placeholder:text-faint focus:border-accent focus:outline-none" />
        <div className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center">
          {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin text-faint" aria-label="Searching" />}
          {(q || place) && !busy && (
            <button type="button" onClick={clear} aria-label="Clear search" className="rounded p-1 text-faint hover:text-ink">
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
          <button type="submit" className="rounded px-1.5 py-1 text-xs font-medium text-accent hover:bg-raised">Go</button>
        </div>
      </form>
      {(results || error) && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-md border border-line bg-surface text-sm shadow-lg" aria-live="polite">
          {error && <p className="px-3 py-2 text-xs text-muted">{error}</p>}
          {results && (
            <ul>
              {results.map((r, k) => (
                <li key={`${r.lat},${r.lon},${k}`} className="border-b border-line last:border-0">
                  <button type="button" onClick={() => pick(r)} className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-raised">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate text-ink">{shortPlace(r.label)}</span>
                      <span className="block truncate text-xs text-faint">{r.label}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {place && !results && !error && (
        <p className={clsx("mt-1 flex items-center gap-1.5 truncate text-xs md:rounded-md md:bg-surface/95 md:px-2 md:py-1 md:shadow-sm md:backdrop-blur", nearby ? "text-ink" : "text-muted")}
           aria-live="polite">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D93025]" aria-hidden />
          <span className="truncate">
            {nearby ? `${nearby} active incident${nearby === 1 ? "" : "s"} within 2 km` : "No active incidents within 2 km"}
            <span className="text-faint">. Distances are measured from here.</span>
          </span>
        </p>
      )}
    </div>
  );
}
