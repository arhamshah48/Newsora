"use client";

import clsx from "clsx";
import type { Topic } from "@/lib/types";
import { momentum } from "@/lib/newsFilters";

function Momentum({ level }: { level: 1 | 2 | 3 }) {
  const label = level === 3 ? "Strong momentum" : level === 2 ? "Building" : "Steady";
  return (
    <span className="flex items-end gap-[2px]" role="img" aria-label={label} title={label}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={clsx("w-[3px] rounded-[1px]", i <= level ? "bg-signal" : "bg-line")} style={{ height: 4 + i * 3 }} />
      ))}
    </span>
  );
}

/**
 * Trending clusters with a momentum indicator and coverage counts. Selecting one focuses the stories,
 * live developments and map markers on it; selecting it again clears the focus.
 */
export default function TrendingClusters({ topics, focused, onFocus, className }: {
  topics: Topic[]; focused: string | null; onFocus: (t: string | null) => void; className?: string;
}) {
  if (topics.length === 0) {
    return <p className="text-sm text-muted">Not enough independent coverage in this view to identify trending topics.</p>;
  }
  const top = Math.max(...topics.map((t) => t.score));
  return (
    <ul className={clsx("flex flex-wrap gap-2", className)}>
      {topics.map((t) => {
        const on = focused === t.topic;
        return (
          <li key={t.topic}>
            <button
              type="button"
              onClick={() => onFocus(on ? null : t.topic)}
              aria-pressed={on}
              className={clsx(
                "group flex items-center gap-2.5 rounded-md border px-2.5 py-1.5 text-left transition-colors",
                on ? "border-signal bg-signal/10" : "border-line hover:border-ink/40",
              )}
            >
              <Momentum level={momentum(t, top)} />
              <span className="text-sm font-medium text-ink">{t.topic}</span>
              <span className="text-2xs tabular-nums text-faint" title={`${t.articleCount} reports from ${t.publisherCount} publishers`}>
                {t.articleCount} reports
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
