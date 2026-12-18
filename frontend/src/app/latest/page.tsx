"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { scopeKey, useScope } from "@/lib/profile";
import PageHeader from "@/components/pages/PageHeader";
import ScopeSwitch from "@/components/profile/ScopeSwitch";
import TrendingTopics from "@/components/news/TrendingTopics";
import LatestFeed from "@/components/home/LatestFeed";
import { EmptyState, ErrorState, RowsSkeleton, SectionHeader, Skeleton } from "@/components/ui/States";

/** Latest and Trending in one place: what is rising on the left, every article on the right. */
export default function LatestAndTrendingPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <LatestAndTrending />
    </Suspense>
  );
}

function LatestAndTrending() {
  const view = useSearchParams().get("view");
  const initialSort = view === "trending" ? "trending" : view === "important" ? "important" : "latest";
  const scope = useScope();
  const topics = useQuery({
    queryKey: ["trending", 30, scopeKey(scope.countries)],
    queryFn: () => api.trending(30, scope.countries),
    enabled: scope.ready,
  });
  return (
    <div>
      <PageHeader title="Latest & Trending">
        Every article as it arrives, and the topics more independent publishers are covering than usual. Social media and search
        activity are not used.
      </PageHeader>
      <ScopeSwitch className="-mt-2 mb-6" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <LatestFeed key={initialSort} initialSort={initialSort} title="News feed" pageSize={30} />
        <section className="lg:sticky lg:top-20 lg:self-start">
          <SectionHeader title="Trending topics" />
          {(topics.isLoading || !scope.ready) && <RowsSkeleton rows={8} />}
          {topics.error && <ErrorState error={topics.error} onRetry={() => topics.refetch()} />}
          {topics.data && (topics.data.length === 0
            ? <EmptyState title="Nothing is trending yet">Trends need a few hours of collected news from your countries.</EmptyState>
            : <TrendingTopics topics={topics.data} />)}
        </section>
      </div>
    </div>
  );
}
