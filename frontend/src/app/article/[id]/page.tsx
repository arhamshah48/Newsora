"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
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
import { BackLink, Gist, PublisherMark, ReadingProgress, StoryLink } from "@/components/news/StoryParts";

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
      <ReadingProgress />
      <BackLink />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={article.status} />
        {article.categories.map((c) => <CategoryTag key={c} slug={c} />)}
        <CountryTag iso={article.country} name={article.countryName} />
      </div>
      <h1 className="headline max-w-4xl text-balance text-3xl leading-[1.12] md:text-[2.6rem]">{article.title}</h1>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
        <span className="inline-flex items-center gap-2">
          <PublisherMark name={article.publisher} size="sm" />
          <span className="font-medium text-ink">{article.publisher}</span>
          {hostOf(article.url) && <span className="text-faint">{hostOf(article.url)}</span>}
        </span>
        <time dateTime={article.publishedAt}>{formatDateTime(article.publishedAt)}</time>
        <CoverageBadge count={article.coverage} />
      </div>

      <SafeImage priority src={article.imageUrl} alt="" category={article.category} label={article.publisher}
                 className={clsx("rise mt-6 w-full rounded-2xl", article.imageUrl ? "aspect-[16/9] md:aspect-[21/9]" : "aspect-[5/2] md:aspect-[4/1]")} />

      <div className={clsx("mt-8 grid gap-10", related.length > 0 ? "lg:grid-cols-[minmax(0,1fr)_300px]" : "max-w-3xl")}>
        <div className="min-w-0">
          <Gist text={summary} type={summaryType} category={article.category} />
          {description && description !== article.summary && (
            <figure className="rise mt-5 flex gap-3 rounded-2xl bg-raised/60 p-4" style={{ ["--i" as string]: 2 }}>
              <PublisherMark name={article.publisher} />
              <div className="min-w-0">
                <figcaption className="text-xs font-medium text-muted">From {article.publisher}</figcaption>
                <blockquote className="mt-1 text-sm leading-relaxed text-ink/85">{description}</blockquote>
              </div>
            </figure>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {href && (
              <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="btn-primary rounded-full">
                Read the full article <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <SaveButton item={articleSaveItem(article)} label />
            <ShareButtons title={article.title} path={`/article/${article.id}`} />
          </div>
          <p className="mt-3 text-xs text-faint">
            Newsora shows headlines, short excerpts and summaries only. The full article is on {article.publisher}&apos;s site.
          </p>
          {story && <StoryLink href={`/story/${story.id}`} headline={story.headline} sources={story.publisherCount} category={article.category} />}
          {otherCoverage.length > 0 && (
            <section className="mt-12">
              <SectionHeader title="Other outlets reporting this" />
              <ArticleList articles={otherCoverage} compact />
            </section>
          )}
        </div>
        {related.length > 0 && (
          <aside className="lg:sticky lg:top-20 lg:self-start">
            <SectionHeader title="Related stories" />
            <div className="space-y-6">{related.slice(0, 4).map((s, n) => <StoryCard key={s.id} story={s} showImage={false} i={n} />)}</div>
          </aside>
        )}
      </div>
    </article>
  );
}
