"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { scopeKey, useScope } from "@/lib/profile";
import ScopeSwitch from "@/components/profile/ScopeSwitch";
import PageHeader from "@/components/pages/PageHeader";
import { StoryCard } from "@/components/news/StoryCards";
import { EmptyState, ErrorState, RowsSkeleton, SectionHeader } from "@/components/ui/States";

export default function BreakingPage() {
  const scope = useScope();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["developing", scopeKey(scope.countries)], queryFn: () => api.developing(scope.countries), enabled: scope.ready,
  });
  const breaking = data?.filter((s) => s.status === "BREAKING") ?? [];
  const developing = data?.filter((s) => s.status === "DEVELOPING") ?? [];
  return (
    <div>
      <PageHeader eyebrow="Live" title="Breaking News">
        A story is marked <strong className="text-breaking">breaking</strong> only when several independent publishers report the same
        significant event within a few hours. <strong className="text-developing">Developing</strong> stories are still receiving new reports.
      </PageHeader>
      <ScopeSwitch className="-mt-2 mb-6" />
      {(isLoading || !scope.ready) && <RowsSkeleton rows={6} />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && (
        <div className="space-y-10">
          <section>
            <SectionHeader title="Breaking" />
            {breaking.length === 0
              ? <EmptyState title="No major breaking developments right now">This page updates automatically when that changes.</EmptyState>
              : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{breaking.map((s) => <StoryCard key={s.id} story={s} />)}</div>}
          </section>
          <section>
            <SectionHeader title="Developing stories" />
            {developing.length === 0
              ? <EmptyState title="No developing stories">No stories are currently receiving rapid follow-up coverage.</EmptyState>
              : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{developing.map((s) => <StoryCard key={s.id} story={s} />)}</div>}
          </section>
        </div>
      )}
    </div>
  );
}
