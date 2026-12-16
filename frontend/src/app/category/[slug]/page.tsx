"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import PageHeader from "@/components/pages/PageHeader";
import StoryGridPage from "@/components/pages/StoryGridPage";
import { EmptyState, ErrorState, RowsSkeleton } from "@/components/ui/States";

export default function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["category", slug], queryFn: () => api.category(slug) });
  if (isLoading) return <RowsSkeleton rows={8} />;
  if (error) return error instanceof ApiError && error.status === 404
    ? <EmptyState title="Unknown category">There is no category called “{slug}”.</EmptyState>
    : <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return null;
  return (
    <div>
      <PageHeader eyebrow="Category" title={data.category.name}>{data.category.description}</PageHeader>
      <StoryGridPage featured={data.featured} topStories={data.topStories} trending={data.trending} related={data.related}
                     feed={{ category: slug, title: `Latest in ${data.category.name}` }}
                     emptyText={`No ${data.category.name.toLowerCase()} stories have been collected in the last two days.`} />
    </div>
  );
}
