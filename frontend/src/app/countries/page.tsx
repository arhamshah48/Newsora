"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Search } from "lucide-react";
import { api } from "@/lib/api";
import { useProfile } from "@/lib/profile";
import { countryList } from "@/lib/format";
import LinkList from "@/components/ui/LinkList";
import PageHeader from "@/components/pages/PageHeader";
import { SectionHeader } from "@/components/ui/States";

/** Continents in the order they're listed, with the region page for each where there is one. */
const GROUPS: { id: string; title: string; region?: string }[] = [
  { id: "north-america", title: "North America" },
  { id: "latin-america", title: "Latin America & Caribbean", region: "/region/latin-america" },
  { id: "europe", title: "Europe", region: "/region/europe" },
  { id: "middle-east", title: "Middle East", region: "/region/middle-east" },
  { id: "africa", title: "Africa", region: "/region/africa" },
  { id: "asia-pacific", title: "Asia-Pacific", region: "/region/asia-pacific" },
  { id: "other", title: "Elsewhere" },
];

/** Country pages carry their menu region; Canada, the US and India have regions of their own. */
const continent = (region: string | null) => {
  const r = region === "canada" || region === "united-states" ? "north-america" : region === "india" ? "asia-pacific" : region;
  return GROUPS.some((g) => g.id === r) ? r : "other";
};

/** Every country the reader doesn't follow, by continent, each linking to its country page. */
export default function OtherCountriesPage() {
  const { data, isPending, isError } = useQuery({ queryKey: ["countries"], queryFn: api.countries, staleTime: 3600_000 });
  const chosen = useProfile().data?.countries ?? [];
  const [q, setQ] = useState("");
  const groups = useMemo(() => {
    const mine = new Set(chosen.map((c) => c.toUpperCase()));
    const t = q.trim().toLowerCase();
    const rest = (data ?? []).filter((c) => !mine.has(c.iso2) && (!t || c.name.toLowerCase().includes(t) || c.iso2.toLowerCase() === t));
    return GROUPS.map((g) => ({
      ...g,
      items: rest.filter((c) => continent(c.region) === g.id),
    })).filter((g) => g.items.length);
  }, [data, chosen, q]);
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={chosen.length ? "Other countries" : "All countries"}>
        {chosen.length
          ? <>News from countries beyond the ones you follow ({countryList(chosen)}). <Link href="/welcome?edit=1&next=/countries" className="text-accent hover:underline">Change your countries</Link></>
          : "News from any country."}
      </PageHeader>
      <label className="relative block max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
        <span className="sr-only">Find a country</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a country"
               className="h-9 w-full rounded-md border border-line bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
      </label>
      {isError && <p className="mt-6 text-sm text-developing">The country list didn&apos;t load. Try again in a moment.</p>}
      {isPending && <div className="skeleton mt-6 h-64 rounded-lg" />}
      {!isPending && !groups.length && !isError && <p className="mt-6 text-sm text-muted">No country matches “{q}”.</p>}
      <div className="mt-6 space-y-8">
        {groups.map((g) => (
          <section key={g.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <SectionHeader title={g.title} />
              {g.region && <Link href={g.region} className="tap shrink-0 text-sm text-accent hover:underline">All {g.title.split(" &")[0]} news</Link>}
            </div>
            <LinkList columns={2} items={g.items.map((c) => ({ href: `/country/${c.iso2.toLowerCase()}`, label: c.name, country: c.iso2 }))} />
          </section>
        ))}
      </div>
    </div>
  );
}
