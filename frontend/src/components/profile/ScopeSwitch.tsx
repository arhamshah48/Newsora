"use client";

import Link from "next/link";
import clsx from "clsx";
import { flag } from "@/lib/format";
import { useScope } from "@/lib/profile";

/** Switch the news between the account's own countries and everywhere. */
export default function ScopeSwitch({ className }: { className?: string }) {
  const { mine, chosen, setMine } = useScope();
  if (!chosen.length) return null;
  return (
    <div className={clsx("flex flex-wrap items-center gap-2", className)}>
      <div role="radiogroup" aria-label="Whose news" className="inline-flex rounded-md border border-line bg-surface p-0.5 text-xs">
        <button type="button" role="radio" aria-checked={mine} onClick={() => setMine(true)}
                className={clsx("rounded px-2.5 py-1 font-medium transition-colors", mine ? "bg-accent text-on-accent" : "text-muted hover:text-ink")}>
          <span aria-hidden className="mr-1">{chosen.slice(0, 4).map(flag).join(" ")}</span>
          My countries
        </button>
        <button type="button" role="radio" aria-checked={!mine} onClick={() => setMine(false)}
                className={clsx("rounded px-2.5 py-1 font-medium transition-colors", !mine ? "bg-accent text-on-accent" : "text-muted hover:text-ink")}>
          Everywhere
        </button>
      </div>
      <Link href="/welcome?edit=1" className="tap text-xs text-accent hover:underline">Change countries</Link>
    </div>
  );
}
