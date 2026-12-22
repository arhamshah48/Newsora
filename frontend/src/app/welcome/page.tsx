"use client";

import Select from "@/components/ui/Select";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Check } from "lucide-react";
import { api } from "@/lib/api";
import { countryLabel, flag } from "@/lib/format";
import { useProfile } from "@/lib/profile";
import { Skeleton } from "@/components/ui/States";

const MAX = 12;

export default function WelcomePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Welcome />
    </Suspense>
  );
}

/** First stop after signing up (and where countries are changed later): pick the countries whose news to follow. */
function Welcome() {
  const router = useRouter();
  const params = useSearchParams();
  const editing = params.get("edit") === "1";
  const next = (() => {
    const n = params.get("next");
    return n && n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") && !n.startsWith("/welcome") ? n : "/news";
  })();
  const profile = useProfile();
  const all = useQuery({ queryKey: ["countries"], queryFn: api.countries, staleTime: Infinity });
  const [picked, setPicked] = useState<string[] | null>(null);
  const [other, setOther] = useState("");

  // Start from what the account already has.
  useEffect(() => {
    if (picked !== null || !profile.data) return;
    let start = profile.data.countries ?? [];
    // Countries chosen on the Join form, if the account was created before they could be saved.
    if (!start.length) {
      try {
        const kept = JSON.parse(localStorage.getItem("wnp.pendingCountries") ?? "[]");
        if (Array.isArray(kept)) start = kept.filter((c): c is string => typeof c === "string" && /^[A-Z]{2}$/.test(c)).slice(0, MAX);
      } catch { /* nothing kept */ }
    }
    setPicked(start);
  }, [profile.data, picked]);

  const rated = useMemo(() => (profile.data?.coverage ?? []).filter((c) => c.rated > 0)
    .sort((a, b) => countryLabel(a.iso2).localeCompare(countryLabel(b.iso2))), [profile.data]);
  const ratedSet = useMemo(() => new Set(rated.map((c) => c.iso2)), [rated]);
  const chosen = picked ?? [];
  const extra = chosen.filter((c) => !ratedSet.has(c));
  const toggle = (iso: string) =>
    setPicked((p) => (p ?? []).includes(iso) ? (p ?? []).filter((c) => c !== iso) : (p ?? []).length >= MAX ? p : [...(p ?? []), iso]);

  const save = () => profile.save.mutate(chosen, { onSuccess: () => {
    try { localStorage.removeItem("wnp.pendingCountries"); } catch { /* storage off */ }
    router.push(next);
  } });

  return (
    <div className="mx-auto max-w-4xl py-2">
      <header className="welcome-rise">
        <h1 className="headline text-3xl md:text-[2.6rem] md:leading-[1.1]">Whose news do you follow?</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted md:text-base">
          Pick the countries you want first. Your news, briefing and map lean to them, and you can switch to everywhere at any time.
          Sources in each country are ranked by how many people read them and how much they trust them.
        </p>
      </header>

      {!profile.data ? <Skeleton className="mt-8 h-72" /> : (
        <>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Countries with rated national sources">
            {rated.map((c, i) => {
              const on = chosen.includes(c.iso2);
              return (
                <li key={c.iso2} className="welcome-rise" style={{ animationDelay: `${60 + i * 35}ms` }}>
                  <button type="button" aria-pressed={on} onClick={() => toggle(c.iso2)}
                          className={clsx("press group flex h-full w-full items-start gap-3 rounded-lg border p-3.5 text-left transition-colors",
                            on ? "border-accent bg-accent/[0.07] ring-1 ring-accent" : "border-line bg-surface hover:border-ink/30")}>
                    <span aria-hidden className="text-3xl leading-none">{flag(c.iso2)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">{countryLabel(c.iso2)}</span>
                        <span aria-hidden className={clsx("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                          on ? "border-accent bg-accent text-on-accent" : "border-line text-transparent group-hover:border-ink/40")}>
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      </span>
                      <span className="mt-1 block text-xs leading-snug text-muted">{c.top.join(", ")}</span>
                      <span className="mt-1 block text-[11px] text-faint">{c.rated} rated national source{c.rated === 1 ? "" : "s"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-6 rounded-lg border border-line bg-surface p-4">
            <label htmlFor="other-country" className="text-sm font-medium text-ink">Another country</label>
            <p className="text-xs text-muted">News about it from the publishers above and international outlets. It has no rated national sources yet.</p>
            <div className="mt-2 flex gap-2">
              <Select id="other-country" className="flex-1" value={other} onChange={setOther} searchable placeholder="Choose a country…"
                      options={(all.data ?? []).filter((c) => !chosen.includes(c.iso2) && !ratedSet.has(c.iso2))
                        .map((c) => ({ value: c.iso2, label: c.name ?? c.iso2, icon: <span aria-hidden>{flag(c.iso2)}</span> }))} />
              <button type="button" className="btn shrink-0" disabled={!other || chosen.length >= MAX}
                      onClick={() => { toggle(other); setOther(""); }}>Add</button>
            </div>
            {extra.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {extra.map((c) => (
                  <li key={c}><button type="button" className="chip" onClick={() => toggle(c)} aria-label={`Remove ${countryLabel(c)}`}>{flag(c)} {countryLabel(c)} ×</button></li>
                ))}
              </ul>
            )}
          </div>

          <div className="sticky bottom-20 z-10 mt-6 lg:static flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-bg/95 p-3 shadow-sm backdrop-blur lg:bottom-4">
            <p className="text-sm text-muted" aria-live="polite">
              {chosen.length === 0 ? "Choose at least one country." : `${chosen.length} of ${MAX} chosen: ${chosen.map(flag).join(" ")}`}
            </p>
            <div className="flex items-center gap-3">
              {profile.save.error && <span role="alert" className="text-xs text-breaking">{profile.save.error.message}</span>}
              {editing && <button type="button" className="text-sm text-muted hover:text-ink" onClick={() => router.back()}>Cancel</button>}
              <button type="button" className="btn btn-primary" disabled={!chosen.length || profile.save.isPending} onClick={save}>
                {profile.save.isPending ? "Saving…" : editing ? "Save countries" : "Show my news"}
              </button>
            </div>
          </div>
          <p className="mt-4 text-[11px] text-faint">
            Audience reach and trust: Reuters Institute Digital News Report 2025. See how sources are rated on the <a className="underline" href="/about#sources">About page</a>.
          </p>
        </>
      )}
    </div>
  );
}
