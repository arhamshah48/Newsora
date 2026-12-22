"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import Select from "@/components/ui/Select";
import { countryLabel, flag } from "@/lib/format";

export const MAX_COUNTRIES = 12;

interface List { countries: { iso2: string; name?: string | null }[]; rated: string[] }

/** The browser's own country, from its language settings ("en-CA" gives CA), as a first guess. */
function guess(valid: Set<string>): string[] {
  if (typeof navigator === "undefined") return [];
  const out: string[] = [];
  for (const l of navigator.languages ?? [navigator.language]) {
    const region = l.split("-")[1]?.toUpperCase();
    if (region && /^[A-Z]{2}$/.test(region) && valid.has(region) && !out.includes(region)) out.push(region);
  }
  return out.slice(0, 2);
}

/**
 * The Join form's country field: the countries whose news the new account follows. It starts from the browser's
 * own country where it can tell, and lists countries with rated national sources first.
 */
export default function JoinCountries({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const list = useQuery({
    queryKey: ["signup-countries"],
    queryFn: async () => {
      const r = await fetch("/api/auth/countries");
      if (!r.ok) throw new Error("The country list didn't load.");
      return (await r.json()) as List;
    },
    staleTime: Infinity,
  });
  const [seeded, setSeeded] = useState(false);
  const all = useMemo(() => new Set((list.data?.countries ?? []).map((c) => c.iso2)), [list.data]);
  useEffect(() => {
    if (seeded || !list.data) return;
    setSeeded(true);
    if (!value.length) { const g = guess(all); if (g.length) onChange(g); }
  }, [seeded, list.data, all, value.length, onChange]);

  const options = useMemo(() => {
    const rated = new Set(list.data?.rated ?? []);
    return (list.data?.countries ?? [])
      .filter((c) => !value.includes(c.iso2))
      .sort((a, b) => Number(rated.has(b.iso2)) - Number(rated.has(a.iso2)) || (a.name ?? a.iso2).localeCompare(b.name ?? b.iso2))
      .map((c) => ({ value: c.iso2, label: c.name ?? countryLabel(c.iso2), hint: rated.has(c.iso2) ? "Rated sources" : undefined,
                     icon: <span aria-hidden>{flag(c.iso2)}</span> }));
  }, [list.data, value]);

  return (
    <div>
      <label htmlFor="join-countries" className="mb-1.5 block text-[13px] font-medium text-ink">Countries to follow</label>
      {value.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1.5" aria-label="Chosen countries">
          {value.map((c) => (
            <li key={c}>
              <button type="button" onClick={() => onChange(value.filter((v) => v !== c))} aria-label={`Remove ${countryLabel(c)}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-raised pl-2.5 pr-2 text-[13px] text-ink transition-colors hover:border-ink/30">
                <span aria-hidden>{flag(c)}</span>{countryLabel(c)}<X className="h-3.5 w-3.5 text-faint" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Select id="join-countries" value="" onChange={(v: string) => { if (v && value.length < MAX_COUNTRIES) onChange([...value, v]); }}
              options={options} searchable block disabled={!list.data || value.length >= MAX_COUNTRIES}
              placeholder={list.isError ? "The list didn't load. You can choose after joining." : !list.data ? "Loading countries…"
                : value.length >= MAX_COUNTRIES ? `Up to ${MAX_COUNTRIES} countries` : value.length ? "Add another country…" : "Choose a country…"} />
      <p className="mt-1.5 text-[12px] text-faint">Your news, briefing and map lean to these. You can change them later.</p>
    </div>
  );
}
