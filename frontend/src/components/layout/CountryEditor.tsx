"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Check, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { useProfile } from "@/lib/profile";
import { countryLabel, flag } from "@/lib/format";

const MAX = 12; // the server's limit (MAX_COUNTRIES)

/**
 * Change the countries you follow without leaving the page: tick countries on or off, then save.
 * The menu, news and map switch at once (the save is optimistic) and go back if the server refuses.
 */
export default function CountryEditor({ onClose, onSave }: { onClose: () => void; onSave: (countries: string[]) => void }) {
  const profile = useProfile();
  const all = useQuery({ queryKey: ["countries"], queryFn: api.countries, staleTime: Infinity });
  const [picked, setPicked] = useState<string[]>(() => profile.data?.countries ?? []);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    search.current?.focus();
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [onClose]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const rows = (all.data ?? []).filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.iso2.toLowerCase() === needle);
    // Followed countries first, then alphabetical.
    return rows.sort((a, b) => Number(picked.includes(b.iso2)) - Number(picked.includes(a.iso2)) || a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all.data, q]);

  const toggle = (iso: string) => {
    setError(null);
    setPicked((cur) => {
      if (cur.includes(iso)) return cur.filter((c) => c !== iso);
      if (cur.length >= MAX) { setError(`You can follow up to ${MAX} countries. Remove one first.`); return cur; }
      return [...cur, iso];
    });
  };

  // Optimistic: close straight away; the menu already shows the new countries. The save itself runs in the
  // menu (which stays on screen), so a refusal can still put the old countries back and say so.
  const save = () => { onSave(picked); onClose(); };

  const unchanged = [...picked].sort().join() === [...(profile.data?.countries ?? [])].sort().join();

  // Rendered at the top of the page so the sidebar's own layout can't clip it.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/30 p-0 sm:items-center sm:p-4"
         onMouseDown={(e) => { if (!box.current?.contains(e.target as Node)) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="country-editor-title"
           className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-xl border border-line bg-surface shadow-xl sm:rounded-xl">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 id="country-editor-title" className="text-base font-semibold text-ink">Your countries</h2>
            <p className="mt-0.5 text-xs text-muted">News, the briefing and the map lean to these. Up to {MAX}.</p>
          </div>
          <button onClick={onClose} className="rounded p-1 text-faint hover:bg-raised hover:text-ink" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {picked.length > 0 && (
          <ul className="flex flex-wrap gap-1.5 border-b border-line px-5 py-3" aria-label="Following">
            {picked.map((c) => (
              <li key={c}>
                <button type="button" onClick={() => toggle(c)} className="chip" aria-label={`Stop following ${countryLabel(c)}`}>
                  {flag(c)} {countryLabel(c)} <X className="h-3 w-3" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}

        <label className="relative mx-5 mt-3 block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
          <span className="sr-only">Find a country</span>
          <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a country"
                 className="h-9 w-full rounded-md border border-line bg-bg pl-8 pr-3 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
        </label>

        <ul className="mt-2 min-h-0 flex-1 overflow-y-auto px-3 pb-2">
          {all.isPending && <li className="px-2 py-3 text-sm text-muted">Loading countries…</li>}
          {all.isError && <li className="px-2 py-3 text-sm text-developing">Couldn&apos;t load the country list. Close this and try again.</li>}
          {list.map((c) => {
            const on = picked.includes(c.iso2);
            return (
              <li key={c.iso2}>
                <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(c.iso2)}
                        className={clsx("flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm",
                          on ? "bg-raised font-medium text-ink" : "text-muted hover:bg-raised/60 hover:text-ink")}>
                  <span className="w-5 text-center text-[15px] leading-none" aria-hidden>{flag(c.iso2)}</span>
                  <span className="flex-1 truncate">{c.name}</span>
                  <span className={clsx("flex h-4 w-4 items-center justify-center rounded border",
                    on ? "border-accent bg-accent text-white" : "border-line")} aria-hidden>
                    {on && <Check className="h-3 w-3" />}
                  </span>
                </button>
              </li>
            );
          })}
          {all.data && !list.length && <li className="px-2 py-3 text-sm text-muted">No country matches “{q}”.</li>}
        </ul>

        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3">
          <p className="min-h-[1rem] text-xs text-developing" role="alert">{error}</p>
          <div className="flex shrink-0 gap-2">
            <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-muted hover:bg-raised hover:text-ink">Cancel</button>
            <button onClick={save} disabled={unchanged}
                    className="rounded-md bg-ink px-3.5 py-1.5 text-sm font-medium text-bg disabled:opacity-40">
              Save countries
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Saving countries from the Regions menu: optimistic, with a short note if the server refuses. */
export function useCountrySave() {
  const { save } = useProfile();
  const [error, setError] = useState<string | null>(null);
  return {
    error,
    clear: () => setError(null),
    save: (countries: string[]) => save.mutate(countries, {
      onError: () => setError("Couldn't save your countries. Your previous choice is back."),
    }),
  };
}
