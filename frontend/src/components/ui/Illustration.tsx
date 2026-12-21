import clsx from "clsx";

/**
 * Small drawn scenes for empty states, in the theme's own colours.
 * "watch": a map tile with a pin whose rings pulse like an alert. "briefing": an envelope over a map with a pin.
 */
export default function Illustration({ kind, className }: { kind: "watch" | "briefing"; className?: string }) {
  return (
    <svg viewBox="0 0 160 110" className={clsx("h-auto w-40", className)} aria-hidden fill="none">
      {/* Map tile: land, a river, roads. */}
      <rect x="14" y="18" width="132" height="80" rx="14" className="fill-raised stroke-line" strokeWidth="1.5" />
      <path d="M14 70c20-8 34 6 52-2s30-22 52-14 22 6 28 2" className="stroke-accent/20" strokeWidth="7" strokeLinecap="round" />
      <path d="M40 18v80M14 46h132M100 18c-4 26 6 52 0 80" className="stroke-line" strokeWidth="1.5" strokeDasharray="3 4" />
      {kind === "briefing" && (
        <g className="float-y">
          <rect x="54" y="30" width="62" height="42" rx="7" className="fill-bg stroke-ink/70" strokeWidth="1.8" />
          <path d="m56 33 29 21 29-21" className="stroke-ink/70" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M64 62h18M64 66h12" className="stroke-signal" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {/* The watched place: pin with alert rings. */}
      <g transform={kind === "briefing" ? "translate(112 62)" : "translate(80 56)"}>
        <circle r="10" className="ill-ring fill-signal/10 stroke-signal/60" strokeWidth="1.2" />
        <circle r="10" className="ill-ring ill-ring-late fill-none stroke-signal/40" strokeWidth="1.2" />
        <path d="M0 4c-6-7-9-11-9-15a9 9 0 0 1 18 0c0 4-3 8-9 15z" transform="translate(0 -6)" className="fill-signal" />
        <circle cy="-17" r="3.2" className="fill-bg" />
      </g>
    </svg>
  );
}
