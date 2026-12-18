"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { plural } from "@/lib/format";
import LinkList from "@/components/ui/LinkList";
import { REGIONS } from "@/lib/taxonomy";
import PageHeader from "@/components/pages/PageHeader";
import StoryGridPage from "@/components/pages/StoryGridPage";
import CountryView from "@/components/pages/CountryView";
import { EmptyState, ErrorState, RowsSkeleton, SectionHeader } from "@/components/ui/States";

export default function RegionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const single = REGIONS.find((r) => r.slug === slug && "iso" in r) as { iso: string } | undefined;
  if (single) return <CountryView iso={single.iso} />;
  return <MultiCountryRegion slug={slug} />;
}

function MultiCountryRegion({ slug }: { slug: string }) {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["region", slug], queryFn: () => api.region(slug) });
  if (isLoading) return <RowsSkeleton rows={8} />;
  if (error) return error instanceof ApiError && error.status === 404
    ? <EmptyState title="Unknown region">There is no region called “{slug}”.</EmptyState>
    : <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return null;
  const active = data.countries.filter((c) => c.stories > 0);
  return (
    <div>
      <PageHeader eyebrow="Region" title={data.name}>News from across {data.name}, combined from every country in the region.</PageHeader>
      <StoryGridPage featured={data.featured} topStories={data.topStories} trending={data.trending}
                     feed={{ region: slug, title: `Latest from ${data.name}` }}
                     emptyText={`No stories from ${data.name} have been collected in the last two days.`}>
        {active.length > 0 && (
          <section>
            <SectionHeader title="Countries in the news" eyebrow="Last 48 hours" />
            <LinkList items={active.map((c) => ({
              href: `/country/${c.iso2.toLowerCase()}`, label: c.name ?? c.iso2, country: c.iso2, meta: plural(c.stories, "story", "stories"),
            }))} />
          </section>
        )}
      </StoryGridPage>
    </div>
  );
}
