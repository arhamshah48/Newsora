"use client";

import Link from "next/link";
import clsx from "clsx";
import { useId } from "react";
import { useIsFetching } from "@tanstack/react-query";

/** The app mark: a location pin sending out radar waves (same artwork as src/app/icon.svg). */
export function LogoMark({ className, busy = false }: { className?: string; busy?: boolean }) {
  // Unique gradient ids: the header and sidebar each render a mark, and one of them is often display:none.
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const bg = `wnp-bg-${uid}`, pin = `wnp-pin-${uid}`;
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={clsx(className, busy && "wnp-busy")}>
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#12233a" /><stop offset="1" stopColor="#070a10" /></linearGradient>
        <linearGradient id={pin} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7dd3fc" /><stop offset="1" stopColor="#0284c7" /></linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill={`url(#${bg})`} />
      <path d="M27 13.3a16.5 16.5 0 0 1 16.5 16.5" fill="none" stroke="#38bdf8" strokeWidth="3.6" strokeLinecap="round" opacity=".9" className="wnp-arc wnp-arc-1" />
      <path d="M27 6.3a23.5 23.5 0 0 1 23.5 23.5" fill="none" stroke="#38bdf8" strokeWidth="3.6" strokeLinecap="round" opacity=".45" className="wnp-arc wnp-arc-2" />
      <path d="M27 55s-13-14.6-13-25.2a13 13 0 0 1 26 0C40 40.4 27 55 27 55z" fill={`url(#${pin})`} />
      <circle cx="27" cy="29.8" r="5.2" fill="#070a10" />
    </svg>
  );
}

/** Text wordmark: "WhatsNew" in ink, "Peeps" in accent, preceded by the app mark. */
export default function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  // The radar arcs ripple while fresh data is loading, so the mark doubles as the activity signal.
  const busy = useIsFetching() > 0;
  return (
    <Link href="/" className={clsx("group inline-flex items-center gap-2 select-none", className)} aria-label="WhatsNewPeeps home">
      <LogoMark busy={busy} className="h-7 w-7 shrink-0 transition-transform group-hover:scale-105" />
      {!compact && (
        <span className="font-serif text-[1.2rem] font-bold leading-none tracking-tight">
          <span className="text-ink">WhatsNew</span>
          <span className="text-accent">Peeps</span>
        </span>
      )}
    </Link>
  );
}
