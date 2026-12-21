import Link from "next/link";
import clsx from "clsx";
import type { Article, Story } from "@/lib/types";
import SafeImage from "@/components/ui/SafeImage";
import TimeAgo from "@/components/ui/TimeAgo";
import { CategoryTag, CountryTag, CoverageBadge, StatusBadge } from "@/components/ui/Badges";
import { SaveButton } from "@/components/ui/Actions";
import Summary from "./Summary";
import { catStyle } from "@/lib/taxonomy";
import { articleSaveItem, storySaveItem } from "./saveItems";

function Meta({ publisher, time, extra }: { publisher?: string | null; time?: string | null; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-faint">
      {publisher && <span className="font-medium text-muted">{publisher}</span>}
      {publisher && time && <span aria-hidden>·</span>}
      <TimeAgo iso={time} />
      {extra}
    </div>
  );
}

/** Large lead story: image, headline, summary, attribution, coverage count. */
export function FeaturedStory({ story, priority = true }: { story: Story; priority?: boolean }) {
  return (
    <article className="cat rise group grid gap-4 md:grid-cols-5" style={catStyle(story.category)}>
      <Link href={`/story/${story.id}`} className="cat-ring pic-lift relative block overflow-hidden rounded-xl md:col-span-3" tabIndex={-1}>
        <SafeImage priority={priority} src={story.imageUrl} alt="" category={story.category} label={story.lead?.publisher}
                   className="aspect-[16/9] w-full transition-transform duration-700 group-hover:scale-[1.03]" />
      </Link>
      <div className="flex flex-col gap-2 md:col-span-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={story.status} />
          <CategoryTag slug={story.category} />
          <CountryTag iso={story.country} name={story.countryName} />
        </div>
        <h3 className="headline text-2xl leading-tight md:text-[1.7rem]">
          <Link href={`/story/${story.id}`} className="link-quiet">{story.headline}</Link>
        </h3>
        <Summary text={story.summary} type={story.summaryType} clamp={4} />
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <Meta publisher={story.lead?.publisher} time={story.lastUpdatedAt} extra={<CoverageBadge count={story.publisherCount} className="ml-1" />} />
          <SaveButton item={storySaveItem(story)} />
        </div>
      </div>
    </article>
  );
}

/** Medium story card used in grids. */
export function StoryCard({ story, showImage = true, i = 0 }: { story: Story; showImage?: boolean; /** Position, for the entrance stagger. */ i?: number }) {
  return (
    <article className="cat rise group flex flex-col gap-2" style={{ ...catStyle(story.category), "--i": i } as React.CSSProperties}>
      {showImage && (
        <Link href={`/story/${story.id}`} className="cat-ring pic-lift block overflow-hidden rounded-xl" tabIndex={-1}>
          <SafeImage src={story.imageUrl} alt="" category={story.category} label={story.lead?.publisher}
                     className="aspect-[16/9] w-full transition-transform duration-700 group-hover:scale-[1.03]" />
        </Link>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={story.status} />
        <CategoryTag slug={story.category} />
        <CountryTag iso={story.country} name={story.countryName} />
      </div>
      <h3 className="headline text-[1.05rem] leading-snug">
        <Link href={`/story/${story.id}`} className="link-quiet">{story.headline}</Link>
      </h3>
      <Summary text={story.summary} type={story.summaryType} clamp={3} showLabel={false} />
      <div className="mt-auto flex items-center justify-between gap-2">
        <Meta publisher={story.lead?.publisher} time={story.lastUpdatedAt} extra={<CoverageBadge count={story.publisherCount} />} />
        <SaveButton item={storySaveItem(story)} />
      </div>
    </article>
  );
}

/** Compact row for feeds and lists. */
export function ArticleRow({ article, compact = false, showSummary = true }: { article: Article; compact?: boolean; showSummary?: boolean }) {
  const href = `/article/${article.id}`;
  return (
    <article className={clsx("cat group flex gap-3", compact ? "py-2.5" : "py-3.5")} style={catStyle(article.category)}>
      {!compact && (
        <Link href={href} className="cat-ring pic-lift hidden shrink-0 overflow-hidden rounded-lg sm:block" tabIndex={-1}>
          <SafeImage src={article.imageUrl} alt="" category={article.category} className="h-[72px] w-[112px] transition-transform duration-500 group-hover:scale-[1.04]" />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <StatusBadge status={article.status} />
          <CategoryTag slug={article.category} />
          <CountryTag iso={article.country} name={article.countryName} />
        </div>
        <h3 className={clsx("headline leading-snug", compact ? "text-[0.95rem]" : "text-base")}>
          <Link href={href} className="link-quiet">{article.title}</Link>
        </h3>
        {showSummary && !compact && <Summary text={article.summary} type={article.summaryType} clamp={2} showLabel={false} className="mt-1" />}
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <Meta publisher={article.publisher} time={article.publishedAt} extra={<CoverageBadge count={article.coverage} />} />
          <SaveButton item={articleSaveItem(article)} />
        </div>
      </div>
    </article>
  );
}

export function ArticleList({ articles, compact }: { articles: Article[]; compact?: boolean }) {
  return (
    <div className="divide-y divide-line">
      {articles.map((a) => <ArticleRow key={a.id} article={a} compact={compact} />)}
    </div>
  );
}

/** Text-only story row (no image) for side columns. */
export function StoryRow({ story }: { story: Story }) {
  return (
    <article className="py-3">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <StatusBadge status={story.status} />
        <CategoryTag slug={story.category} />
      </div>
      <h3 className="headline text-[0.95rem] leading-snug">
        <Link href={`/story/${story.id}`} className="link-quiet">{story.headline}</Link>
      </h3>
      <div className="mt-1"><Meta publisher={story.lead?.publisher} time={story.lastUpdatedAt} extra={<CoverageBadge count={story.publisherCount} />} /></div>
    </article>
  );
}
