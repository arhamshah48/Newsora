"use client";

import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, hostOf, safeHref } from "@/lib/format";
import SafeImage from "@/components/ui/SafeImage";
import Summary from "@/components/news/Summary";
import { ArticleList, StoryCard } from "@/components/news/StoryCards";
import { articleSaveItem } from "@/components/news/saveItems";
import { SaveButton, ShareButtons } from "@/components/ui/Actions";
import { CategoryTag, CountryTag, CoverageBadge, StatusBadge } from "@/components/ui/Badges";
import { EmptyState, ErrorState, RowsSkeleton, SectionHeader } from "@/components/ui/States";

export default function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const valid = /^\d+$/.test(id);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["article", id], queryFn: () => api.article(id), enabled: valid });
  if (!valid) return <EmptyState title="Article not found" />;
  if (isLoading) return <RowsSkeleton rows={8} />;
  if (error) return error instanceof ApiError && error.status === 404
    ? <EmptyState title="Article not found">It may have been archived.</EmptyState>
    : <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return null;
  const { article, story, otherCoverage, related, description } = data;
  const href = safeHref(article.url);
  // Prefer the cluster's AI summary when one exists; otherwise show the publisher's own description.
  const summary = story?.summaryType === "AI" ? story.summary : article.summary;
  const summaryType = story?.summaryType === "AI" ? "AI" : article.summaryType;

  return (
    <article className="mx-auto max-w-5xl">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={article.status} />
        {article.categories.map((c) => <CategoryTag key={c} slug={c} />)}
        <CountryTag iso={article.country} name={article.countryName} />
      </div>
      <h1 className="headline text-3xl leading-tight md:text-[2.4rem]">{article.title}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <span className="font-medium text-ink">{article.publisher}</span>
        {hostOf(article.url) && <span className="text-faint">{hostOf(article.url)}</span>}
        <time dateTime={article.publishedAt}>{formatDateTime(article.publishedAt)}</time>
        <CoverageBadge count={article.coverage} />
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <SafeImage priority src={article.imageUrl} alt="" category={article.category} className="rise mb-5 aspect-[16/9] w-full rounded-xl" />
          <Summary text={summary} type={summaryType} className="text-[1.05rem] leading-relaxed" />
          {description && description !== article.summary && (
            <div className="mt-4 rounded border border-line bg-surface p-3">
              <p className="eyebrow mb-1">From {article.publisher}</p>
              <p className="text-sm text-muted">{description}</p>
            </div>
          )}
          <p className="mt-4 text-xs text-faint">
            Newsora shows headlines, short excerpts and summaries only. Read the full article on the publisher&apos;s site.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {href && (
              <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="btn-primary">
                Read original <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <SaveButton item={articleSaveItem(article)} label />
            <ShareButtons title={article.title} path={`/article/${article.id}`} />
          </div>
          {story && (
            <p className="mt-6 text-sm">
              Part of the story <Link href={`/story/${story.id}`} className="font-medium text-accent hover:underline">“{story.headline}”</Link>
              {story.publisherCount > 1 && <> · covered by {story.publisherCount} sources</>}
            </p>
          )}
          {otherCoverage.length > 0 && (
            <section className="mt-10">
              <SectionHeader title="Other publishers reporting this" />
              <ArticleList articles={otherCoverage} compact />
            </section>
          )}
        </div>
        <aside>
          {related.length > 0 && (
            <>
              <SectionHeader title="Related stories" />
              <div className="space-y-6">{related.slice(0, 4).map((s) => <StoryCard key={s.id} story={s} showImage={false} />)}</div>
            </>
          )}
        </aside>
      </div>
    </article>
  );
}
