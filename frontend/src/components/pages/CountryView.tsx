"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { flag, plural } from "@/lib/format";
import { categoryName, regionName } from "@/lib/taxonomy";
import PageHeader from "./PageHeader";
import LatestFeed from "@/components/home/LatestFeed";
import TrendingTopics from "@/components/news/TrendingTopics";
import { ArticleList, FeaturedStory, StoryCard, StoryRow } from "@/components/news/StoryCards";
import { EmptyState, ErrorState, RowsSkeleton, SectionHeader } from "@/components/ui/States";

export default function CountryView({ iso }: { iso: string }) {
  const code = iso.toUpperCase();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["country", code], queryFn: () => api.country(code) });
  if (isLoading) return <RowsSkeleton rows={8} />;
  if (error) {
    if (error instanceof ApiError && error.status === 404) return <EmptyState title="Unknown country">We don&apos;t recognise the code “{iso}”.</EmptyState>;
    return <ErrorState error={error} onRetry={() => refetch()} />;
  }
  if (!data) return null;
  const [featured, ...rest] = data.topStories;
  return (
    <div>
      <PageHeader eyebrow={regionName(data.country.region) ?? "Country"} title={<><span aria-hidden className="mr-2">{flag(code)}</span>{data.country.name}</>}>
        {plural(data.stories24h, "story", "stories")} from {plural(data.articles24h, "report")} in the last 24 hours.
      </PageHeader>
      {data.breaking.length > 0 && (
        <section className="mb-8 rounded-md border border-breaking/40 bg-breaking/5 p-4">
          <h2 className="eyebrow mb-1 text-breaking">Breaking &amp; developing</h2>
          <div className="divide-y divide-line">{data.breaking.map((s) => <StoryRow key={s.id} story={s} />)}</div>
        </section>
      )}
      {!featured && data.latest.length === 0 ? (
        <EmptyState title="No recent coverage">No stories about {data.country.name} have been collected in the last few days.</EmptyState>
      ) : (
        <div className="space-y-10">
          {featured && (
            <section>
              <SectionHeader title={`Top stories in ${data.country.name}`} />
              <FeaturedStory story={featured} />
              {rest.length > 0 && <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{rest.slice(0, 6).map((s) => <StoryCard key={s.id} story={s} />)}</div>}
            </section>
          )}
          <div className="grid gap-x-8 gap-y-8 md:grid-cols-2">
            {Object.entries(data.sections).filter(([, l]) => l.length > 0).map(([slug, list]) => (
              <section key={slug}>
                <SectionHeader title={categoryName(slug) ?? slug} href={`/category/${slug}`} />
                <ArticleList articles={list.slice(0, 4)} compact />
              </section>
            ))}
            {data.international.length > 0 && (
              <section>
                <SectionHeader title="International developments" eyebrow={`Stories involving ${data.country.name} and other countries`} />
                <ArticleList articles={data.international.slice(0, 5)} compact />
              </section>
            )}
          </div>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
            <LatestFeed country={code} title={`Latest from ${data.country.name}`} />
            <aside>
              <SectionHeader title="Trending here" />
              <TrendingTopics topics={data.trending} />
              <p className="mt-6 text-xs text-muted">
                <Link className="text-accent hover:underline" href="/explore">Explore other countries on the map →</Link>
              </p>
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
