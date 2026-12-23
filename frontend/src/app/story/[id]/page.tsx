"use client";

import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { ExternalLink } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, plural, safeHref } from "@/lib/format";
import { regionName } from "@/lib/taxonomy";
import SafeImage from "@/components/ui/SafeImage";
import TimeAgo from "@/components/ui/TimeAgo";
import Summary from "@/components/news/Summary";
import { StoryCard } from "@/components/news/StoryCards";
import { storySaveItem } from "@/components/news/saveItems";
import { SaveButton, ShareButtons } from "@/components/ui/Actions";
import { CategoryTag, CountryTag, CoverageBadge, StatusBadge } from "@/components/ui/Badges";
import { EmptyState, ErrorState, RowsSkeleton, SectionHeader } from "@/components/ui/States";
import { BackLink, CoverageCard, Gist, PublisherMark, ReadingProgress } from "@/components/news/StoryParts";

export default function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const valid = /^\d+$/.test(id);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["story", id], queryFn: () => api.story(id), enabled: valid });
  if (!valid) return <EmptyState title="Story not found" />;
  if (isLoading) return <RowsSkeleton rows={8} />;
  if (error) return error instanceof ApiError && error.status === 404
    ? <EmptyState title="Story not found">It may have been archived.</EmptyState>
    : <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return null;
  const { story, timeline, related } = data;
  const leadUrl = safeHref(story.lead?.url);
  const newCount = timeline.filter((t) => t.newSinceSummary).length;

  return (
    <article className="mx-auto max-w-5xl">
      <ReadingProgress />
      <BackLink />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={story.status} />
        <CategoryTag slug={story.category} />
        <CountryTag iso={story.country} name={story.countryName} />
        {story.region && regionName(story.region) !== story.countryName && <span className="text-xs text-faint">{regionName(story.region)}</span>}
      </div>
      <h1 className="headline max-w-4xl text-balance text-3xl leading-[1.12] md:text-[2.8rem]">{story.headline}</h1>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
        {story.lead?.publisher && (
          <span className="inline-flex items-center gap-2">
            <PublisherMark name={story.lead.publisher} size="sm" />
            <span>First by <span className="font-medium text-ink">{story.lead.publisher}</span></span>
          </span>
        )}
        <span><time dateTime={story.firstPublishedAt}>{formatDateTime(story.firstPublishedAt)}</time></span>
        <span>Updated <TimeAgo iso={story.lastUpdatedAt} /></span>
        <CoverageBadge count={story.publisherCount} />
      </div>

      <SafeImage priority src={story.imageUrl} alt="" category={story.category} label={story.lead?.publisher}
                 className={clsx("rise mt-6 w-full rounded-2xl", story.imageUrl ? "aspect-[16/9] md:aspect-[21/9]" : "aspect-[5/2] md:aspect-[4/1]")} />

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <Gist text={story.summary} type={story.summaryType} category={story.category}>
            {story.summaryType === "AI" && story.summaryGeneratedAt && (
              <p className="mt-3 text-2xs text-faint">
                Summary generated {formatDateTime(story.summaryGeneratedAt)} from the reports below. It may not reflect every detail. Read the original reporting to confirm.
              </p>
            )}
          </Gist>
          {newCount > 0 && story.summaryType === "AI" && (
            <p className="mt-3 rounded-xl border border-developing/40 bg-developing/10 px-3 py-2 text-sm text-developing">
              {plural(newCount, "new report")} since this summary was written. They are marked “New” in the timeline.
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {leadUrl && (
              <a href={leadUrl} target="_blank" rel="noopener noreferrer nofollow" className="btn-primary rounded-full">
                Read the original at {story.lead?.publisher} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <SaveButton item={storySaveItem(story)} label />
            <ShareButtons title={story.headline} path={`/story/${story.id}`} />
          </div>

          <section className="mt-12">
            <SectionHeader title="How the coverage unfolded" eyebrow={`${plural(timeline.length, "report")}, newest first`} />
            <ol className="relative mt-5 space-y-4 before:absolute before:bottom-4 before:left-[17px] before:top-4 before:w-px before:bg-line">
              {[...timeline].reverse().map(({ article, latest, newSinceSummary }, n) => {
                const href = safeHref(article.url);
                return (
                  <li key={article.id} className="rise relative flex gap-4" style={{ ["--i" as string]: n }}>
                    <span className="relative z-10 mt-1">
                      <PublisherMark name={article.publisher} />
                      {latest && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-signal ring-2 ring-bg animate-pulse" />}
                    </span>
                    <div className={clsx("min-w-0 flex-1 rounded-xl border bg-surface p-4 transition-colors hover:border-faint",
                      latest ? "border-signal/40" : "border-line")}>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-faint">
                        <span className="font-medium text-muted">{article.publisher}</span>
                        <time dateTime={article.publishedAt}>{formatDateTime(article.publishedAt)}</time>
                        {latest && <span className="rounded-full bg-signal/10 px-2 py-0.5 font-medium text-signal">Latest</span>}
                        {newSinceSummary && <span className="rounded-full bg-developing/15 px-2 py-0.5 font-medium text-developing">New since summary</span>}
                      </div>
                      <p className="mt-1 font-display text-[1.05rem] font-semibold leading-snug">
                        <Link href={`/article/${article.id}`} className="link-quiet">{article.title}</Link>
                      </p>
                      {article.summary && <Summary text={article.summary} type={article.summaryType} clamp={2} showLabel={false} className="mt-1 text-sm" />}
                      {href && <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="tap mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">Read at {article.publisher} <ExternalLink className="h-3 w-3" /></a>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <aside className="space-y-8 lg:sticky lg:top-20 lg:self-start">
          <CoverageCard publishers={story.publishers} />
          {story.keywords.length > 0 && (
            <div>
              <h2 className="mb-2 text-xs font-medium text-muted">Topics</h2>
              <ul className="flex flex-wrap gap-1.5">
                {story.keywords.slice(0, 12).map((k) => (
                  <li key={k}><Link className="inline-flex rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted transition-colors hover:border-faint hover:text-ink" href={`/search?q=${encodeURIComponent(k)}`}>{k}</Link></li>
                ))}
              </ul>
            </div>
          )}
          {related.length > 0 && (
            <div>
              <SectionHeader title="Related stories" />
              <div className="space-y-6">{related.slice(0, 4).map((s, n) => <StoryCard key={s.id} story={s} showImage={false} i={n} />)}</div>
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}
