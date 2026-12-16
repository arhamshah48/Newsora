"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { flag, plural } from "@/lib/format";
import { categoryName, regionName } from "@/lib/taxonomy";
import { ArticleList, StoryRow } from "@/components/news/StoryCards";
import TrendingTopics from "@/components/news/TrendingTopics";
import { EmptyState, ErrorState, RowsSkeleton } from "@/components/ui/States";

/** Side drawer with a country's news, opened from the map. */
export default function CountryPanel({ iso, onClose }: { iso: string; onClose: () => void }) {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["country", iso], queryFn: () => api.country(iso) });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const nothing = data && data.topStories.length === 0 && data.latest.length === 0;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Country news">
      <button className="absolute inset-0 bg-black/50" onClick={onClose} aria-label="Close panel" />
      <aside className="relative flex h-full w-full max-w-md flex-col border-l border-line bg-bg shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-line p-4">
          <div>
            <p className="eyebrow">{data ? regionName(data.country.region) : "Loading"}</p>
            <h2 className="headline flex items-center gap-2 text-2xl">
              <span aria-hidden>{flag(iso)}</span>{data?.country.name ?? iso}
            </h2>
            {data && (
              <p className="mt-0.5 text-xs text-muted">
                {plural(data.stories24h, "story", "stories")} from {plural(data.articles24h, "report")} in the last 24 hours
              </p>
            )}
          </div>
          <button onClick={onClose} className="rounded p-1.5 text-muted hover:bg-raised hover:text-ink" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto p-4">
          {isLoading && <RowsSkeleton rows={6} />}
          {error && <ErrorState error={error} onRetry={() => refetch()} />}
          {nothing && <EmptyState title="No recent coverage">We haven&apos;t collected stories about {data!.country.name} in the last few days.</EmptyState>}
          {data && !nothing && (
            <>
              {data.breaking.length > 0 && (
                <section>
                  <h3 className="eyebrow mb-1 text-breaking">Breaking &amp; developing</h3>
                  <div className="divide-y divide-line">{data.breaking.slice(0, 3).map((s) => <StoryRow key={s.id} story={s} />)}</div>
                </section>
              )}
              <section>
                <h3 className="eyebrow mb-1">Latest important headlines</h3>
                <div className="divide-y divide-line">{data.topStories.slice(0, 5).map((s) => <StoryRow key={s.id} story={s} />)}</div>
              </section>
              {Object.entries(data.sections).filter(([, list]) => list.length > 0).map(([slug, list]) => (
                <section key={slug}>
                  <h3 className="eyebrow mb-1">{categoryName(slug)}</h3>
                  <ArticleList articles={list.slice(0, 3)} compact />
                </section>
              ))}
              {data.international.length > 0 && (
                <section>
                  <h3 className="eyebrow mb-1">International developments involving {data.country.name}</h3>
                  <ArticleList articles={data.international.slice(0, 4)} compact />
                </section>
              )}
              <section>
                <h3 className="eyebrow mb-2">Trending in {data.country.name}</h3>
                <TrendingTopics topics={data.trending} variant="chips" />
              </section>
            </>
          )}
        </div>
        <div className="border-t border-line p-4">
          <Link href={`/country/${iso.toLowerCase()}`} className="btn-primary w-full justify-center">View all news from this country</Link>
        </div>
      </aside>
    </div>
  );
}
