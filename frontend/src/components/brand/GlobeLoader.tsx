import { useId } from "react";
import clsx from "clsx";
import { EMBLEMS } from "@/components/ui/brandPaths";

/*
 * The Newsora globe drawing itself, on a loop: orbits and grid trace in, the coral signal pings, then it
 * fades and starts again. Used as the loading screen. With reduced motion it is the still logo.
 */
export function GlobeMark({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const e = EMBLEMS.detail;
  const m = e.marker;
  return (
    <svg viewBox="0 0 48 48" className={clsx("globe-loader overflow-visible", className)} aria-hidden>
      <mask id={`gl${uid}`} maskUnits="userSpaceOnUse" x="-4" y="-4" width="56" height="56">
        <rect x="-4" y="-4" width="56" height="56" fill="#fff" />
        <circle cx={m.cx} cy={m.cy} r={m.hole} fill="#000" />
      </mask>
      <g fill="none" strokeWidth={0.9} strokeLinecap="round" mask={`url(#gl${uid})`} className="globe-loader-lines stroke-ink">
        {e.lines.map(({ t, ...a }, i) => {
          const Tag = t;
          return <Tag key={i} pathLength={1} style={{ animationDelay: `${(i % 6) * 0.07}s` }} {...(a as Record<string, string | number>)} />;
        })}
      </g>
      <circle cx={m.cx} cy={m.cy} r={m.ring} fill="none" strokeWidth={0.6} className="globe-loader-ping stroke-signal" />
      <circle cx={m.cx} cy={m.cy} r={m.ring} fill="none" strokeWidth={m.ringStroke} className="globe-loader-ring stroke-signal" />
      <circle cx={m.cx} cy={m.cy} r={m.dot} className="globe-loader-dot fill-signal" />
    </svg>
  );
}

/** A centred loading state: the drawing globe and a short label for screen readers (and sighted users if given). */
export default function GlobeLoader({ label = "Loading", full = false, showLabel = false }: { label?: string; full?: boolean; showLabel?: boolean }) {
  return (
    <div role="status" aria-live="polite"
         className={clsx("flex flex-col items-center justify-center gap-4", full ? "fixed inset-0 z-[60] bg-bg" : "min-h-[50vh] w-full")}>
      <GlobeMark className="h-20 w-20 md:h-24 md:w-24" />
      <span className={showLabel ? "text-sm text-muted" : "sr-only"}>{label}</span>
    </div>
  );
}
