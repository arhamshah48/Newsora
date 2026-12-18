"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { useState } from "react";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/storage";
import { scopeKey, useScope } from "@/lib/profile";
import { ArticleList } from "@/components/news/StoryCards";
import { EmptyState, ErrorState, RowsSkeleton } from "@/components/ui/States";

const TABS = [
  { key: "latest", label: "Latest" },
  { key: "important", label: "Most Important" },
  { key: "trending", label: "Trending" },
] as const;

type Sort = (typeof TABS)[number]["key"];

/** Paged article feed with Latest / Most Important / Trending ordering. */
export default function LatestFeed({ category, country, region, initialSort = "latest", pageSize = 20, title = "Latest news", showTabs = true }: {
  category?: string; country?: string; region?: string; initialSort?: Sort; pageSize?: number; title?: string; showTabs?: boolean;
}) {
  const [sort, setSort] = useState<Sort>(initialSort);
  const { prefs } = usePrefs();
  const scope = useScope();
  // An explicit country or region wins; otherwise the reader's own countries (unless they chose everywhere).
  const countries = country || region ? null : scope.countries;
  const q = useInfiniteQuery({
    queryKey: ["feed", sort, category, country, region, pageSize, scopeKey(countries)],
    queryFn: ({ pageParam }) => api.feed({ sort, category, country, region, countries, page: pageParam, size: pageSize }),
    enabled: scope.ready,
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });
  // Hide publishers the reader has muted in Settings.
  const muted = new Set(prefs.publishers.map((p) => p.toLowerCase()));
  const items = (q.data?.pages.flatMap((p) => p.items) ?? []).filter((a) => !muted.has(a.publisher.toLowerCase()));

  return (
    <section aria-label={title}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b border-line pb-2">
        <h2 className="headline text-lg">{title}</h2>
        {showTabs && (
          <div role="tablist" aria-label="Sort feed" className="flex gap-1">
            {TABS.map((t) => (
              <button key={t.key} role="tab" aria-selected={sort === t.key} onClick={() => setSort(t.key)}
                      className={clsx("rounded px-2.5 py-1 text-xs font-medium transition-colors",
                        sort === t.key ? "bg-accent/15 text-accent" : "text-muted hover:bg-raised hover:text-ink")}>
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {(q.isLoading || !scope.ready) && <RowsSkeleton rows={6} />}
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && items.length === 0 && <EmptyState title="Nothing here yet">No articles have been collected for this view in the last few days.</EmptyState>}
      {items.length > 0 && <ArticleList articles={items} compact={prefs.density === "compact"} />}
      {q.hasNextPage && (
        <div className="mt-4 flex justify-center">
          <button className="btn" onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage}>
            {q.isFetchingNextPage ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </section>
  );
}
