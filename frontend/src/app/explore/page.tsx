"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { plural } from "@/lib/format";
import { REGION_NAV } from "@/components/layout/nav";
import LinkList from "@/components/ui/LinkList";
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
            <LinkList columns={2} items={active.map((c) => ({
              href: `/country/${c.iso2.toLowerCase()}`, label: c.name ?? c.iso2, country: c.iso2, meta: plural(c.stories, "story", "stories"),
            }))} />
          )}
        </section>
        <section>
          <SectionHeader title="Regions" />
          <LinkList items={REGION_NAV.map((r) => ({ href: r.href, label: r.label, icon: r.icon, country: r.flag }))} />
        </section>
      </div>
    </div>
  );
}
