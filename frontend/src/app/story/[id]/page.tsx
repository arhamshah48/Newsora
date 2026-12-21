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
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={story.status} />
        <CategoryTag slug={story.category} />
        <CountryTag iso={story.country} name={story.countryName} />
        {story.region && <span className="text-xs text-faint">{regionName(story.region)}</span>}
      </div>
      <h1 className="headline text-3xl leading-tight md:text-[2.6rem]">{story.headline}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <span>First reported {formatDateTime(story.firstPublishedAt)}</span>
        <span aria-hidden>·</span>
        <span>Updated <TimeAgo iso={story.lastUpdatedAt} /></span>
        <CoverageBadge count={story.publisherCount} />
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <SafeImage priority src={story.imageUrl} alt="" category={story.category} className="rise mb-5 aspect-[16/9] w-full rounded-xl" />
          <Summary text={story.summary} type={story.summaryType} className="text-[1.05rem] leading-relaxed" />
          {story.summaryType === "AI" && story.summaryGeneratedAt && (
            <p className="mt-2 text-2xs text-faint">
              Summary generated {formatDateTime(story.summaryGeneratedAt)} from the reports below. It may not reflect every detail. Read the original reporting to confirm.
            </p>
          )}
          {newCount > 0 && story.summaryType === "AI" && (
            <p className="mt-3 rounded border border-developing/40 bg-developing/10 px-3 py-2 text-sm text-developing">
              {plural(newCount, "new report")} since this summary was written. They are marked “New” in the timeline.
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {leadUrl && (
              <a href={leadUrl} target="_blank" rel="noopener noreferrer nofollow" className="btn-primary">
                Read original at {story.lead?.publisher} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <SaveButton item={storySaveItem(story)} label />
            <ShareButtons title={story.headline} path={`/story/${story.id}`} />
          </div>

          <section className="mt-10">
            <SectionHeader title="Timeline of coverage" eyebrow={`${plural(timeline.length, "report")}, newest first`} />
            <ol className="relative border-l border-line pl-5">
              {[...timeline].reverse().map(({ article, latest, newSinceSummary }) => {
                const href = safeHref(article.url);
                return (
                  <li key={article.id} className="mb-5 last:mb-0">
                    <span className={clsx("absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full border-2 border-bg",
                      latest ? "bg-accent" : "bg-line")} aria-hidden />
                    <div className="flex flex-wrap items-center gap-2 text-xs text-faint">
                      <time dateTime={article.publishedAt}>{formatDateTime(article.publishedAt)}</time>
                      <span className="font-medium text-muted">{article.publisher}</span>
                      {latest && <span className="chip border-accent/40 py-0 text-accent">Latest</span>}
                      {newSinceSummary && <span className="chip border-developing/40 py-0 text-developing">New since summary</span>}
                    </div>
                    <p className="mt-0.5 font-display text-[1.02rem] font-semibold leading-snug">
                      <Link href={`/article/${article.id}`} className="link-quiet">{article.title}</Link>
                    </p>
                    {article.summary && <Summary text={article.summary} type={article.summaryType} clamp={2} showLabel={false} className="mt-0.5 text-sm" />}
                    {href && <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 inline-flex items-center gap-1 text-xs text-accent hover:underline">Read at {article.publisher} <ExternalLink className="h-3 w-3" /></a>}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <aside className="space-y-8">
          <div>
            <SectionHeader title="Publishers covering this" />
            <ul className="space-y-1 text-sm">
              {story.publishers.map((p) => <li key={p} className="flex items-center gap-2 text-muted"><span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />{p}</li>)}
            </ul>
          </div>
          {story.keywords.length > 0 && (
            <div>
              <SectionHeader title="Topics" />
              <ul className="flex flex-wrap gap-1.5">
                {story.keywords.slice(0, 12).map((k) => <li key={k}><Link className="chip" href={`/search?q=${encodeURIComponent(k)}`}>{k}</Link></li>)}
              </ul>
            </div>
          )}
          {related.length > 0 && (
            <div>
              <SectionHeader title="Related stories" />
              <div className="space-y-6">{related.slice(0, 4).map((s) => <StoryCard key={s.id} story={s} showImage={false} />)}</div>
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}
