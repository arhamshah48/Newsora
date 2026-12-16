"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import PageHeader from "@/components/pages/PageHeader";
import TrendingTopics from "@/components/news/TrendingTopics";
import LatestFeed from "@/components/home/LatestFeed";
import { EmptyState, ErrorState, RowsSkeleton, SectionHeader } from "@/components/ui/States";

export default function TrendingPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["trending", 40], queryFn: () => api.trending(40) });
  return (
    <div>
      <PageHeader eyebrow="Last 6 hours vs. the previous day" title="Trending">
        Topics rise here when more independent publishers report on them than usual. Social media and search activity are not used.
      </PageHeader>
      <div className="grid gap-8 lg:grid-cols-[360px_minmax(0,1fr)]">
        <section>
          <SectionHeader title="Trending topics" />
          {isLoading && <RowsSkeleton rows={8} />}
          {error && <ErrorState error={error} onRetry={() => refetch()} />}
          {data && (data.length === 0 ? <EmptyState title="Nothing is trending yet">Trends need a few hours of collected news.</EmptyState> : <TrendingTopics topics={data} />)}
        </section>
        <LatestFeed initialSort="trending" title="Trending stories" />
      </div>
    </div>
  );
}
