"use client";

import Link from "next/link";
import type { Article, CategoryRef, Story, Topic } from "@/lib/types";
import LatestFeed from "@/components/home/LatestFeed";
import TrendingTopics from "@/components/news/TrendingTopics";
import { FeaturedStory, StoryCard } from "@/components/news/StoryCards";
import { EmptyState, SectionHeader } from "@/components/ui/States";

/** Shared layout for category and region pages. */
export default function StoryGridPage({ featured, topStories, trending, related, feed, emptyText, children }: {
  featured: Story | null; topStories: Story[]; latest?: Article[]; trending: Topic[]; related?: CategoryRef[];
  feed: { category?: string; region?: string; title: string }; emptyText: string; children?: React.ReactNode;
}) {
  const rest = topStories.filter((s) => s.id !== featured?.id);
  return (
    <div className="space-y-10">
      {featured ? (
        <section>
          <SectionHeader title="Featured" />
          <FeaturedStory story={featured} />
        </section>
      ) : (
        <EmptyState title="No recent stories">{emptyText}</EmptyState>
      )}
      {rest.length > 0 && (
        <section>
          <SectionHeader title="Top stories" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{rest.slice(0, 9).map((s) => <StoryCard key={s.id} story={s} />)}</div>
        </section>
      )}
      {children}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <LatestFeed category={feed.category} region={feed.region} title={feed.title} />
        <aside className="space-y-8">
          <div>
            <SectionHeader title="Trending" />
            <TrendingTopics topics={trending} />
          </div>
          {related && related.length > 0 && (
            <div>
              <SectionHeader title="Related categories" />
              <ul className="flex flex-wrap gap-1.5">
                {related.map((c) => <li key={c.slug}><Link className="chip" href={`/category/${c.slug}`}>{c.name}</Link></li>)}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
