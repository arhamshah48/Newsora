import Link from "next/link";
import type { Overview } from "@/lib/types";
import { flag, plural } from "@/lib/format";
import { StatusBadge } from "@/components/ui/Badges";
import TimeAgo from "@/components/ui/TimeAgo";

/** "Here's what's happening around the world" — every number is computed from stored articles. */
export default function GlobalOverview({ overview }: { overview: Overview }) {
  const stats = [
    { label: "Significant stories", value: overview.significantStories, hint: "last 24 hrs, 2+ publishers" },
    { label: "Stories tracked", value: overview.totalStories, hint: "last 24 hrs" },
    { label: "Countries in the news", value: overview.countriesCovered, hint: "last 24 hrs" },
    { label: "Publishers reporting", value: overview.publishersReporting, hint: "last 24 hrs" },
  ];
  return (
    <section aria-labelledby="overview-title" className="card p-4">
      <h2 id="overview-title" className="headline text-xl">Here&apos;s what&apos;s happening around the world.</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="border-l-2 border-line pl-3">
            <dt className="text-2xs uppercase tracking-wider text-faint">{s.label}</dt>
            <dd className="font-display text-2xl tabular-nums text-ink">{s.value.toLocaleString()}</dd>
            <dd className="text-2xs text-faint">{s.hint}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <p className="eyebrow mb-1.5">Developing situations</p>
          {overview.developing.length === 0 ? (
            <p className="text-sm text-muted">No stories are currently flagged as developing.</p>
          ) : (
            <ul className="space-y-1.5">
              {overview.developing.slice(0, 4).map((s) => (
                <li key={s.id} className="flex items-start gap-2 text-sm">
                  <StatusBadge status={s.status} className="mt-0.5 shrink-0" />
                  <Link href={`/story/${s.id}`} className="link-quiet line-clamp-2">{s.headline}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="eyebrow mb-1.5">Most-covered countries</p>
          {overview.topCountries.length === 0 ? (
            <p className="text-sm text-muted">No country activity recorded yet.</p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {overview.topCountries.slice(0, 8).map((c) => (
                <li key={c.iso2}>
                  <Link href={`/country/${c.iso2.toLowerCase()}`} className="chip">
                    <span aria-hidden>{flag(c.iso2)}</span> {c.name ?? c.iso2}
                    <span className="text-faint">· {plural(c.stories, "story", "stories")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {overview.latest[0] && (
            <p className="mt-3 text-xs text-muted">
              Most recent report: <TimeAgo iso={overview.latest[0].publishedAt} /> from {overview.latest[0].publisher}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
