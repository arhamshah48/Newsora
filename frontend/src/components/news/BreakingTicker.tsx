"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pause, Play } from "lucide-react";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/storage";
import TimeAgo from "@/components/ui/TimeAgo";

/**
 * Shows only stories the backend classified as BREAKING (several independent publishers within a
 * short window on a consequential event). When there are none, it says so instead of filling space.
 */
export default function BreakingTicker() {
  const { prefs, update } = usePrefs();
  const { data } = useQuery({ queryKey: ["breaking"], queryFn: api.breaking, refetchInterval: prefs.autoUpdate ? 120_000 : false });
  const seen = useRef<Set<number> | null>(null);

  // Optional browser notifications for newly detected breaking stories.
  useEffect(() => {
    if (!data) return;
    const ids = new Set(data.map((d) => d.storyId));
    if (seen.current && prefs.notifications && typeof Notification !== "undefined" && Notification.permission === "granted") {
      for (const item of data) {
        if (!seen.current.has(item.storyId)) {
          new Notification("Breaking · Newsora", { body: item.headline, tag: `story-${item.storyId}`, icon: "/icon-192.png" });
        }
      }
    }
    seen.current = ids;
  }, [data, prefs.notifications]);

  if (!data) return <div className="h-9 border-b border-line bg-surface" />;

  const paused = prefs.tickerPaused;
  return (
    <div className="flex h-9 items-stretch border-b border-line bg-surface text-sm" role="region" aria-label="Breaking news">
      <div className="flex shrink-0 items-center gap-1.5 bg-breaking px-3 text-2xs font-bold uppercase tracking-wider text-white">
        <span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-white" aria-hidden /> Breaking
      </div>
      {data.length === 0 ? (
        <div className="flex flex-1 items-center px-3 text-xs text-muted">
          No major breaking developments right now.
          <Link href="/latest" className="ml-2 text-accent hover:underline">See the latest news →</Link>
        </div>
      ) : (
        <div className="group relative flex-1 overflow-hidden">
          <div
            className="flex w-max items-center whitespace-nowrap py-2 animate-ticker group-hover:[animation-play-state:paused] focus-within:[animation-play-state:paused]"
            style={{ ["--ticker-duration" as string]: `${Math.max(30, data.length * 14)}s`, animationPlayState: paused ? "paused" : undefined }}
          >
            {[0, 1].map((copy) => (
              <ul key={copy} className="flex items-center" aria-hidden={copy === 1}>
                {data.map((item) => (
                  <li key={`${copy}-${item.storyId}`} className="flex items-center gap-2 px-4">
                    <Link href={`/story/${item.storyId}`} className="font-medium text-ink hover:text-accent" tabIndex={copy === 1 ? -1 : 0}>
                      {item.headline}
                    </Link>
                    <span className="text-xs text-faint">{item.publisher} · <TimeAgo iso={item.publishedAt} /> · {item.publisherCount} sources</span>
                    <span className="ml-2 text-line" aria-hidden>|</span>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      )}
      {data.length > 0 && (
        <button
          type="button"
          onClick={() => update({ tickerPaused: !paused })}
          className="flex shrink-0 items-center border-l border-line px-3 text-muted hover:text-ink"
          aria-label={paused ? "Resume ticker" : "Pause ticker"}
        >
          {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
        </button>
      )}
    </div>
  );
}
