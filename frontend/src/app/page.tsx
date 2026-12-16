"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/storage";
import { HOME_SECTION_TITLES } from "@/lib/taxonomy";
import { flag } from "@/lib/format";
import MapExplorer from "@/components/map/MapExplorer";
import GlobalOverview from "@/components/home/GlobalOverview";
import LatestFeed from "@/components/home/LatestFeed";
import CategoryHighlights from "@/components/home/CategoryHighlights";
import TrendingTopics from "@/components/news/TrendingTopics";
import { FeaturedStory, StoryCard } from "@/components/news/StoryCards";
import { EmptyState, ErrorState, SectionHeader, Skeleton } from "@/components/ui/States";

export default function HomePage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["home"], queryFn: ({ signal }) => api.home(signal) });
  const { prefs } = usePrefs();
  const order = [
    ...prefs.categories.filter((c) => c in HOME_SECTION_TITLES),
    ...Object.keys(HOME_SECTION_TITLES).filter((c) => !prefs.categories.includes(c)),
  ];
  const [lead, ...others] = data?.topStories ?? [];

  return (
    <div className="space-y-8">
      <section aria-label="World map" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <MapExplorer className="h-[42vh] min-h-[300px] lg:h-[44vh]" />
        <div className="hidden min-h-0 lg:block">
          <div className="card flex h-full max-h-[44vh] flex-col p-4">
            <SectionHeader title="Trending now" href="/trending" />
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              {data ? <TrendingTopics topics={data.trending.slice(0, 10)} /> : <Skeleton className="h-40" />}
            </div>
          </div>
        </div>
      </section>

      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {isLoading && <div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-64 md:col-span-2" /><Skeleton className="h-64" /></div>}

      {data && (
        <>
          <GlobalOverview overview={data.overview} />

          {(prefs.countries.length > 0) && (
            <nav aria-label="Your countries" className="flex flex-wrap items-center gap-2 text-sm">
              <span className="eyebrow">Your countries</span>
              {prefs.countries.map((c) => (
                <Link key={c} href={`/country/${c.toLowerCase()}`} className="chip"><span aria-hidden>{flag(c)}</span>{c}</Link>
              ))}
            </nav>
          )}

          <section aria-label="Top stories">
            <SectionHeader title="Top stories" eyebrow="Ranked by coverage, credibility and recency" href="/top" />
            {!lead ? (
              <EmptyState title="Waiting for news">
                No stories have been collected yet. Stories appear here automatically once the news providers respond.
              </EmptyState>
            ) : (
              <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2"><FeaturedStory story={lead} /></div>
                <div className="space-y-5">
                  {others.slice(0, 2).map((s) => <StoryCard key={s.id} story={s} showImage={false} />)}
                </div>
                {others.length > 2 && (
                  <div className="grid gap-6 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-4">
                    {others.slice(2, 9).map((s) => <StoryCard key={s.id} story={s} />)}
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <LatestFeed />
            <aside className="space-y-6 lg:hidden">
              <SectionHeader title="Trending topics" href="/trending" />
              <TrendingTopics topics={data.trending.slice(0, 12)} variant="chips" />
            </aside>
            <aside className="hidden space-y-6 lg:block">
              <div className="card sticky top-24 p-4">
                <SectionHeader title="Developing stories" href="/breaking" />
                {data.overview.developing.length === 0 ? (
                  <p className="text-sm text-muted">Nothing is currently classified as developing.</p>
                ) : (
                  <ul className="space-y-3">
                    {data.overview.developing.slice(0, 6).map((s) => <li key={s.id}><StoryCard story={s} showImage={false} /></li>)}
                  </ul>
                )}
              </div>
            </aside>
          </div>

          <CategoryHighlights highlights={data.highlights} order={order} />
        </>
      )}
    </div>
  );
}
