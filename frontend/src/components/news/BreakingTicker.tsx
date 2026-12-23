"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pause, Play, X } from "lucide-react";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/storage";
import { scopeKey, useScope } from "@/lib/profile";
import TimeAgo from "@/components/ui/TimeAgo";
import { useFeature } from "@/lib/useFeatures";

const DISMISS_KEY = "wnp.breakingDismissed";

/**
 * Shows only stories the backend classified as BREAKING (several independent publishers within a
 * short window on a consequential event). When there are none, it says so instead of filling space.
 */
/** Off with the Breaking News switch. */
export default function BreakingTicker() {
  return useFeature("breaking") ? <Ticker /> : null;
}

function Ticker() {
  const { prefs, update } = usePrefs();
  const scope = useScope();
  const { data } = useQuery({
    queryKey: ["breaking", scopeKey(scope.countries)], queryFn: () => api.breaking(scope.countries), enabled: scope.ready,
    refetchInterval: prefs.autoUpdate ? 120_000 : false,
  });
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

  // Dismissal lasts for this browser session and only for the stories on screen: a new breaking story brings the strip back.
  const [dismissed, setDismissed] = useState<string | null>(null);
  useEffect(() => { try { setDismissed(sessionStorage.getItem(DISMISS_KEY)); } catch { /* storage blocked */ } }, []);
  const signature = data && data.length > 0 ? data.map((d) => d.storyId).sort((a, b) => a - b).join(",") : "";
  if (!data) return <div className="h-8 border-b border-line bg-surface" />;
  if (signature && dismissed === signature) return null;
  const dismiss = () => {
    setDismissed(signature);
    try { sessionStorage.setItem(DISMISS_KEY, signature); } catch { /* storage blocked */ }
  };

  const paused = prefs.tickerPaused;
  return (
    <div className="flex h-8 items-stretch border-b border-line bg-surface text-[13px]" role="region" aria-label="Breaking news">
      <div className="flex shrink-0 items-center gap-1.5 border-r border-line px-3 text-xs font-semibold text-signal">
        <span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-signal motion-reduce:animate-none" aria-hidden /> Breaking
        {data.length > 0 && <span className="tabular-nums text-faint">{data.length}</span>}
      </div>
      {data.length === 0 ? (
        <div className="flex min-w-0 flex-1 items-center gap-2 whitespace-nowrap px-3 text-xs text-muted">
          <span className="min-w-0 truncate"><span className="sm:hidden">Nothing breaking right now.</span><span className="hidden sm:inline">No major breaking developments right now.</span></span>
          <Link href="/latest" className="tap shrink-0 text-accent hover:underline">See the latest news</Link>
        </div>
      ) : (
        <div className="group relative flex-1 overflow-hidden">
          <div
            className="flex w-max items-center whitespace-nowrap py-1.5 animate-ticker group-hover:[animation-play-state:paused] focus-within:[animation-play-state:paused]"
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
                    <span className="ml-2 h-1 w-1 rounded-full bg-signal/70" aria-hidden />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      )}
      {data.length > 0 && (
        <>
          <Link href="/breaking" className="hidden shrink-0 items-center border-l border-line px-3 text-xs font-medium text-ink hover:text-signal sm:flex">
            Jump to breaking
          </Link>
          <button
            type="button"
            onClick={() => update({ tickerPaused: !paused })}
            className="flex shrink-0 items-center border-l border-line px-2.5 text-muted hover:text-ink"
            aria-label={paused ? "Resume ticker" : "Pause ticker"}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <button type="button" onClick={dismiss} className="flex shrink-0 items-center border-l border-line px-2.5 text-muted hover:text-ink" aria-label="Dismiss breaking news strip">
            <X className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
