"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { flag } from "@/lib/format";
import { REGIONS } from "@/lib/taxonomy";
import PageHeader from "@/components/pages/PageHeader";
import MapExplorer from "@/components/map/MapExplorer";
import { SectionHeader } from "@/components/ui/States";

export default function ExplorePage() {
  const { data } = useQuery({ queryKey: ["map"], queryFn: api.map });
  const active = [...(data?.countries ?? [])].sort((a, b) => b.stories - a.stories).slice(0, 30);
  return (
    <div>
      <PageHeader eyebrow="Interactive map" title="Explore the World">
        Shading shows how much news each country generated in the last 48 hours. Markers with a white ring come from official
        monitoring feeds (USGS, GDACS) and sit at their reported coordinates. Other markers are placed at country level, because
        news reports rarely include a precise location.
      </PageHeader>
      <MapExplorer className="h-[62vh] min-h-[360px]" />
      <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_280px]">
        <section>
          <SectionHeader title="Most active countries" eyebrow="Last 48 hours" />
          {active.length === 0 ? <p className="text-sm text-muted">No country activity has been recorded yet.</p> : (
            <ul className="grid gap-x-6 sm:grid-cols-2">
              {active.map((c) => (
                <li key={c.iso2} className="flex items-center justify-between border-b border-line py-2 text-sm">
                  <Link href={`/country/${c.iso2.toLowerCase()}`} className="link-quiet"><span aria-hidden className="mr-1.5">{flag(c.iso2)}</span>{c.name ?? c.iso2}</Link>
                  <span className="tabular-nums text-faint">{c.stories} stories · {c.articles} reports</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <SectionHeader title="Regions" />
          <ul className="flex flex-wrap gap-1.5">
            {REGIONS.map((r) => <li key={r.slug}><Link className="chip" href={`/region/${r.slug}`}>{r.name}</Link></li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
