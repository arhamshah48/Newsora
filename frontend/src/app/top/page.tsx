"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { scopeKey, useScope } from "@/lib/profile";
import ScopeSwitch from "@/components/profile/ScopeSwitch";
import PageHeader from "@/components/pages/PageHeader";
import { FeaturedStory, StoryCard } from "@/components/news/StoryCards";
import { EmptyState, ErrorState, RowsSkeleton } from "@/components/ui/States";

export default function TopStoriesPage() {
  const scope = useScope();
  const q = useInfiniteQuery({
    queryKey: ["top", scopeKey(scope.countries)],
    queryFn: ({ pageParam }) => api.topStories(pageParam, 18, scope.countries),
    enabled: scope.ready,
    initialPageParam: 0,
    getNextPageParam: (l) => (l.hasMore ? l.page + 1 : undefined),
  });
  const stories = q.data?.pages.flatMap((p) => p.items) ?? [];
  const [lead, ...rest] = stories;
  return (
    <div>
      <PageHeader eyebrow="Last 48 hours" title="Top Stories">
        Ranked by how many independent publishers are covering a story, their credibility, recency and severity.
      </PageHeader>
      <ScopeSwitch className="-mt-2 mb-6" />
      {(q.isLoading || !scope.ready) && <RowsSkeleton rows={6} />}
      {q.error && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.data && !lead && <EmptyState title="No stories yet">Stories appear here once news has been collected.</EmptyState>}
      {lead && <FeaturedStory story={lead} />}
      {rest.length > 0 && <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{rest.map((s) => <StoryCard key={s.id} story={s} />)}</div>}
      {q.hasNextPage && <div className="mt-6 flex justify-center"><button className="btn" onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage}>{q.isFetchingNextPage ? "Loading…" : "Load more"}</button></div>}
    </div>
  );
}
