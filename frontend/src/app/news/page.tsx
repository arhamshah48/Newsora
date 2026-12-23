"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/storage";
import { scopeKey, useScope } from "@/lib/profile";
import ScopeSwitch from "@/components/profile/ScopeSwitch";
import { HOME_SECTION_TITLES, regionName } from "@/lib/taxonomy";
import { countryList, plural } from "@/lib/format";
import type { Story, Topic } from "@/lib/types";
import {
  REGION_VIEW, TOPIC_MARKERS, inTopic, isRegion, isTopic, matchesTerm, topicLabel,
  type RegionSlug, type TopicSlug,
} from "@/lib/newsFilters";
import MapExplorer from "@/components/map/MapExplorer";
import CategoryHighlights from "@/components/home/CategoryHighlights";
import NewsFilters from "@/components/news/NewsFilters";
import TrendingClusters from "@/components/news/TrendingClusters";
import { FeaturedStory, StoryCard } from "@/components/news/StoryCards";
import { StatusBadge } from "@/components/ui/Badges";
import TimeAgo from "@/components/ui/TimeAgo";
import CountUp from "@/components/ui/CountUp";
import LinkList from "@/components/ui/LinkList";
import { EmptyState, ErrorState, SectionHeader, Skeleton } from "@/components/ui/States";

type View = { stories: Story[]; trending: Topic[]; countries: string[] | null };

export default function NewsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <News />
    </Suspense>
  );
}

function News() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const rp = params.get("region");
  const tp = params.get("topic");
  const region: RegionSlug | null = isRegion(rp) ? rp : null;
  const topic: TopicSlug | null = isTopic(tp) ? tp : null;
  const [term, setTerm] = useState<string | null>(null);

  // Filters live in the URL so a filtered view can be shared or bookmarked.
  const setFilter = useCallback((key: "region" | "topic", value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value); else next.delete(key);
    setTerm(null);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [params, pathname, router]);
  const clearFilters = useCallback(() => { setTerm(null); router.replace(pathname, { scroll: false }); }, [pathname, router]);

  const mine = useScope();
  const home = useQuery({
    queryKey: ["home", scopeKey(mine.countries)], queryFn: ({ signal }) => api.home(mine.countries, signal), enabled: mine.ready,
  });
  const regionQ = useQuery({ queryKey: ["region", region], queryFn: () => api.region(region!), enabled: !!region });
  const topicQ = useQuery({ queryKey: ["category", topic], queryFn: () => api.category(topic!), enabled: !!topic });
  const { prefs } = usePrefs();

  const active = region && regionQ.error ? regionQ : topic && topicQ.error ? topicQ : region ? regionQ : topic ? topicQ : home;

  // One shape for every filter combination; region + topic narrows the region's stories client-side.
  const view: View | null = useMemo(() => {
    if (region) {
      const d = regionQ.data;
      if (!d) return null;
      const all = dedupe([...(d.featured ? [d.featured] : []), ...d.topStories]);
      const countries = d.countries.map((c) => c.iso2);
      if (!topic) return { stories: all, trending: d.trending, countries };
      // Region + topic: the region's stories in this topic, plus the topic's stories from this region.
      const c = topicQ.data;
      if (!c) return null;
      const inRegion = new Set(countries);
      const fromTopic = [...(c.featured ? [c.featured] : []), ...c.topStories]
        .filter((s) => s.region === region || (s.country != null && inRegion.has(s.country)));
      const stories = dedupe([...all.filter((s) => inTopic(s.category, topic)), ...fromTopic])
        .sort((a, b) => b.publisherCount - a.publisherCount || Date.parse(b.lastUpdatedAt) - Date.parse(a.lastUpdatedAt));
      const trending = d.trending.filter((t) => t.category && inTopic(t.category, topic));
      return { stories, trending, countries };
    }
    if (topic) {
      const d = topicQ.data;
      if (!d) return null;
      return { stories: dedupe([...(d.featured ? [d.featured] : []), ...d.topStories]), trending: d.trending, countries: null };
    }
    const d = home.data;
    return d ? { stories: d.topStories, trending: d.trending, countries: null } : null;
  }, [region, topic, regionQ.data, topicQ.data, home.data]);

  const stories = useMemo(() => (view && term ? view.stories.filter((s) => matchesTerm(s, term)) : view?.stories ?? []), [view, term]);
  const [lead, ...rest] = stories;

  // Live developments: stories flagged breaking/developing in this view, newest update first.
  const developments = useMemo(() => {
    const pool = !region && !topic && !term ? home.data?.overview.developing ?? [] : stories.filter((s) => s.status !== "NORMAL");
    return [...pool].sort((a, b) => Date.parse(b.lastUpdatedAt) - Date.parse(a.lastUpdatedAt)).slice(0, 6);
  }, [region, topic, term, home.data, stories]);

  const focus = useMemo(() => ({
    countries: view?.countries ?? null,
    types: topic && !term ? TOPIC_MARKERS[topic] ?? null : null,
    storyIds: (topic && !TOPIC_MARKERS[topic]) || term ? stories.map((s) => s.id) : null,
    view: region ? REGION_VIEW[region] : null,
  }), [view, topic, term, stories, region]);

  const filtered = !!(region || topic);
  const scope = [region ? regionName(region) : null, topic ? topicLabel(topic) : null].filter(Boolean).join(" / ") || "Global";
  const order = [
    ...prefs.categories.filter((c) => c in HOME_SECTION_TITLES),
    ...Object.keys(HOME_SECTION_TITLES).filter((c) => !prefs.categories.includes(c)),
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          {!filtered && <Greeting />}
          <h1 className="headline text-[1.75rem] leading-tight md:text-[2.1rem]">{filtered ? scope : mine.countries ? `Today in ${countryList(mine.countries)}` : "Today’s world briefing"}</h1>
          <p className="mt-1 text-sm text-muted">
            {home.data
              ? <>Stories ranked by independent coverage and each source’s audience reach and trust. <span className="tabular-nums">{home.data.overview.publishersReporting}</span> publishers reporting from <span className="tabular-nums">{home.data.overview.countriesCovered}</span> countries in the last 24 hours.</>
              : "Stories ranked by independent coverage, credibility and recency."}
          </p>
        </div>
        {!filtered && <ScopeSwitch />}
      </header>

      <NewsFilters region={region} topic={topic} onRegion={(r) => setFilter("region", r)} onTopic={(t) => setFilter("topic", t)} onClear={clearFilters} />

      {term && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Focused on</span>
          <button type="button" onClick={() => setTerm(null)} className="inline-flex items-center gap-1.5 rounded-md border border-signal bg-signal/10 px-2 py-0.5 font-medium text-ink">
            {term} <X className="h-3.5 w-3.5" aria-label="Clear focus" />
          </button>
          <Link href={`/search?q=${encodeURIComponent(term)}`} className="tap text-xs text-accent hover:underline">Search all coverage</Link>
        </div>
      )}

      {active.error && <ErrorState error={active.error} onRetry={() => active.refetch()} />}

      {/* Lead story + right column of briefing cards and live developments. */}
      <section aria-label="Lead stories" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          {!view ? (
            <Skeleton className="aspect-[16/9] w-full md:aspect-[21/9]" />
          ) : !lead ? (
            <EmptyState title={term ? `No lead stories mention “${term}”` : `No ranked stories for ${scope} yet`}>
              {filtered ? "Try a wider region or topic, or clear the filters. " : "Stories appear here once the news providers respond. "}
              {filtered && <button type="button" className="text-accent hover:underline" onClick={clearFilters}>Clear filters</button>}
            </EmptyState>
          ) : (
            <>
              <FeaturedStory story={lead} />
              {rest.length > 0 && (
                <div className="mt-6 grid gap-x-6 gap-y-5 border-t border-line pt-5 sm:grid-cols-2 xl:grid-cols-3">
                  {rest.slice(0, 3).map((s, i) => <StoryCard key={s.id} story={s} showImage={false} i={i + 1} />)}
                </div>
              )}
            </>
          )}
        </div>

        <aside className="min-w-0 space-y-5" aria-label="Briefing">
          {!filtered && home.data && (
            <div className="card hero-panel rise rounded-xl p-4">
              <h2 className="headline text-base">At a glance</h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                {[
                  { label: "Significant stories", value: home.data.overview.significantStories },
                  { label: "Stories tracked", value: home.data.overview.totalStories },
                  { label: "Countries", value: home.data.overview.countriesCovered },
                  { label: "Publishers", value: home.data.overview.publishersReporting },
                ].map((s) => (
                  <div key={s.label}>
                    <dt className="text-2xs text-faint">{s.label}</dt>
                    <dd className="font-display text-2xl font-semibold tabular-nums text-ink"><CountUp value={s.value} /></dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 border-t border-line pt-2 text-2xs text-faint">Last 24 hours. Significant means two or more independent publishers.</p>
            </div>
          )}

          {region && regionQ.data && regionQ.data.countries.length > 0 && (
            <div>
              <h2 className="headline mb-2 text-base">Most covered in {regionName(region)}</h2>
              <LinkList items={regionQ.data.countries.slice(0, 6).map((c) => ({
                href: `/country/${c.iso2.toLowerCase()}`, label: c.name ?? c.iso2, country: c.iso2, meta: plural(c.stories, "story", "stories"),
              }))} />
            </div>
          )}

          <div className="card rise rounded-xl p-4" style={{ "--i": 2 } as React.CSSProperties}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="headline flex items-center gap-2 text-base">
                <span aria-hidden className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ping rounded-full bg-signal/60 motion-reduce:hidden" /><span className="relative h-2 w-2 rounded-full bg-signal" /></span>
                Live developments
              </h2>
              <Link href="/breaking" className="tap text-xs text-accent hover:underline">All</Link>
            </div>
            {!view ? <Skeleton className="mt-3 h-40" /> : developments.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Nothing in this view is flagged as breaking or developing.</p>
            ) : (
              <ol className="mt-3 border-l border-line">
                {developments.map((s) => (
                  <li key={s.id} className="relative pb-3 pl-4 last:pb-0">
                    <span aria-hidden className={`absolute -left-[4.5px] top-1.5 h-2 w-2 rounded-full ${s.status === "BREAKING" ? "bg-signal" : "border border-signal bg-bg"}`} />
                    <div className="flex items-center gap-2 text-2xs text-faint">
                      <TimeAgo iso={s.lastUpdatedAt} className="tabular-nums" />
                      <StatusBadge status={s.status} />
                    </div>
                    <Link href={`/story/${s.id}`} className="link-quiet mt-0.5 line-clamp-2 text-sm font-medium leading-snug text-ink">{s.headline}</Link>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </section>

      {/* Map + trending clusters, both following the filters. */}
      <section aria-label="Map and trending" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <SectionHeader title={filtered ? `Signals: ${scope}` : "Global signals"} />
          <MapExplorer className="h-[38vh] min-h-[280px] lg:h-[420px]" focus={focus} />
        </div>
        <div className="min-w-0">
          <SectionHeader title="Trending" href="/latest?view=trending" />
          {!view ? <Skeleton className="h-40" /> : <TrendingClusters topics={view.trending.slice(0, 12)} focused={term} onFocus={setTerm} />}
          <p className="mt-3 text-2xs text-faint">Bars show momentum: independent publishers, story count and growth against the previous two days.</p>
        </div>
      </section>

      {rest.length > 3 && (
        <section aria-label="More top stories">
          <SectionHeader title={filtered ? `More from ${scope}` : "More top stories"} href={filtered ? undefined : "/top"} />
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {rest.slice(3, 11).map((s, i) => <StoryCard key={s.id} story={s} i={i} />)}
          </div>
        </section>
      )}

      {!filtered && home.data && <CategoryHighlights highlights={home.data.highlights} order={order} />}
    </div>
  );
}

/** "Good morning" by the reader's own clock, with today's date. Rendered on the client so the hour is theirs. */
function Greeting() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); }, []);
  if (!now) return <p className="mb-1 h-5" aria-hidden />;
  const h = now.getHours();
  const part = h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  return (
    <p className="rise mb-1 text-sm font-medium text-muted">
      {part}. It&apos;s {now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}.
    </p>
  );
}

function dedupe(stories: Story[]) {
  const seen = new Set<number>();
  return stories.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
}
