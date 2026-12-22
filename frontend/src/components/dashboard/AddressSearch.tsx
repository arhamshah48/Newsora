"use client";

import { useEffect, useId, useRef, useState } from "react";
import clsx from "clsx";
import { Loader2, MapPin, Search, X } from "lucide-react";
import type { GeocodeResult } from "@/lib/types";

/** "123 Main St, Toronto, Ontario, M5V…, Canada" → "123 Main St, Toronto". */
export function shortPlace(label: string): string {
  const parts = label.split(",").map((s) => s.trim()).filter(Boolean);
  return (parts.slice(0, /^\d/.test(parts[0] ?? "") ? 3 : 2).join(", ") || label).replace(/^(\d+), /, "$1 ");
}

/**
 * Address search with suggestions while you type (after a short pause, through the server's cached
 * /api/geocode/suggest); Enter or the button with nothing highlighted runs the full lookup (/api/geocode).
 * Limited to Canada and the US. Keyboard: arrows move through suggestions, Enter picks, Escape closes.
 * Used by the live map's search and by "Add a location".
 */
export default function AddressSearch({ onPick, onClear, placeholder, label, submitLabel = "Go", variant = "map", hasValue = false }: {
  onPick: (r: GeocodeResult, name: string) => void;
  onClear?: () => void;
  placeholder: string;
  /** For screen readers. */
  label: string;
  submitLabel?: string;
  variant?: "map" | "panel";
  /** Whether something picked earlier is still in use, so the clear button shows. */
  hasValue?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<GeocodeResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const ctl = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const picked = useRef<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const lookup = async (text: string, full: boolean) => {
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setBusy(true);
    try {
      const r = await fetch(`/api/geocode${full ? "" : "/suggest"}?q=${encodeURIComponent(text)}`, { signal: c.signal });
      const body = (await r.json().catch(() => ({}))) as { results?: GeocodeResult[]; error?: string };
      if (!r.ok) throw new Error(r.status === 429 ? "Too many searches. Try again in a minute."
        : full ? "Address search is unavailable right now. Try again in a moment."
        : "Suggestions aren't available right now. Press Enter to search.");
      const list = body.results ?? [];
      setActive(-1);
      if (!list.length) { setResults(null); setError(full ? "No matching address in Canada or the US. Check the spelling, or add the town." : "No suggestions yet. Keep typing, or press Enter to search."); }
      else if (full && list.length === 1) pick(list[0]);
      else { setError(null); setResults(list); }
    } catch (err) {
      if ((err as Error).name !== "AbortError") { setResults(null); setError((err as Error).message || "Address search is unavailable right now."); }
    } finally {
      if (ctl.current === c) setBusy(false);
    }
  };

  // Suggest as the reader types: wait for a 300 ms pause, then look up what's in the box.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const text = q.trim();
    if (text === picked.current) return;
    if (text.length < 3) { ctl.current?.abort(); setBusy(false); setResults(null); setError(null); return; }
    timer.current = setTimeout(() => lookup(text, false), 300);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close the list on a press outside the search.
  useEffect(() => {
    if (!results && !error) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) { setResults(null); setError(null); } };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [results, error]);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (results && active >= 0 && results[active]) { pick(results[active]); return; }
    const text = q.trim();
    if (text.length < 3) { setError("Type at least 3 characters."); return; }
    if (timer.current) clearTimeout(timer.current);
    lookup(text, true);
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!results?.length) { if (e.key === "Escape") { setError(null); } return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (i + 1) % results.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i <= 0 ? results.length - 1 : i - 1)); }
    else if (e.key === "Escape") { e.preventDefault(); setResults(null); setActive(-1); }
  };

  const pick = (r: GeocodeResult) => {
    ctl.current?.abort(); setBusy(false);
    setResults(null); setError(null); setActive(-1);
    const name = shortPlace(r.label);
    picked.current = name;
    setQ(name);
    onPick(r, name);
  };

  const clear = () => { picked.current = null; setQ(""); setResults(null); setError(null); onClear?.(); };
  const open = !!results?.length;
  const map = variant === "map";

  return (
    <div ref={box} className={clsx("relative w-full", map && "pointer-events-auto md:w-80")}>
      <form onSubmit={search} role="search" className="relative">
        <label htmlFor={`${uid}-q`} className="sr-only">{label}</label>
        <Search className="pointer-events-none absolute left-2.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
        <input id={`${uid}-q`} value={q} onChange={(e) => { picked.current = null; setQ(e.target.value); }} onKeyDown={onKey} maxLength={200} autoComplete="off"
               role="combobox" aria-expanded={open} aria-controls={`${uid}-list`} aria-autocomplete="list"
               aria-activedescendant={open && active >= 0 ? `${uid}-opt-${active}` : undefined}
               enterKeyHint="search" placeholder={placeholder}
               className={clsx("w-full border border-line pl-8 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none",
                 map ? "h-9 rounded-xl bg-surface/95 pr-16 shadow-sm backdrop-blur" : "h-9 rounded-lg bg-bg pr-20")} />
        <div className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center">
          {busy && <Loader2 className="mr-1 h-4 w-4 animate-spin text-faint" aria-label="Searching" />}
          {(q || hasValue) && !busy && (
            <button type="button" onClick={clear} aria-label="Clear search" className="rounded p-1 text-faint hover:text-ink">
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
          <button type="submit" className="rounded-lg px-1.5 py-1 text-xs font-medium text-accent hover:bg-raised">{submitLabel}</button>
        </div>
      </form>
      {(open || error) && (
        <div className="sel-panel absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-line bg-surface text-sm shadow-lg" aria-live="polite">
          {error && <p className="px-3 py-2 text-xs text-muted">{error}</p>}
          {open && (
            <ul id={`${uid}-list`} role="listbox" aria-label="Suggested addresses" className="max-h-80 overflow-y-auto">
              {results!.map((r, k) => (
                <li key={`${r.lat},${r.lon},${k}`} id={`${uid}-opt-${k}`} role="option" aria-selected={k === active}
                    className="border-b border-line last:border-0">
                  <button type="button" tabIndex={-1} onMouseEnter={() => setActive(k)} onClick={() => pick(r)}
                          className={clsx("flex w-full items-start gap-2 px-3 py-2 text-left", k === active ? "bg-raised" : "hover:bg-raised")}>
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate text-ink">{shortPlace(r.label)}</span>
                      <span className="block truncate text-xs text-faint">
                        {r.approx ? "Street only: that house number isn't on record, so the pin goes mid-street" : r.label}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
