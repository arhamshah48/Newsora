"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { SlidersHorizontal, X } from "lucide-react";
import { REGION_FILTERS, TOPIC_FILTERS, type RegionSlug, type TopicSlug } from "@/lib/newsFilters";

type Props = {
  region: RegionSlug | null;
  topic: TopicSlug | null;
  onRegion: (r: RegionSlug | null) => void;
  onTopic: (t: TopicSlug | null) => void;
  onClear: () => void;
};

function Options<T extends string>({ label, all, items, value, onChange }: {
  label: string; all: string; items: readonly { slug: T; label: string }[]; value: T | null; onChange: (v: T | null) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5 md:flex-nowrap">
      {[{ slug: null as T | null, label: all }, ...items].map((o) => {
        const on = value === o.slug;
        return (
          <button
            key={o.slug ?? "all"}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.slug)}
            className={clsx(
              "whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
              on ? "border-ink bg-ink text-bg" : "border-line text-muted hover:border-ink/40 hover:text-ink",
            )}
          >
            {o.slug && on && <span aria-hidden className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-signal align-middle" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Region and topic filter: two scrolling rows from tablet up, a drawer on phones. */
export default function NewsFilters(props: Props) {
  const { region, topic, onRegion, onTopic, onClear } = props;
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const active = (region ? 1 : 0) + (topic ? 1 : 0);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  const rows = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <span className="w-14 shrink-0 text-xs text-faint">Region</span>
        <div className="scrollbar-none -mr-1 min-w-0 overflow-x-auto pr-1">
          <Options label="Region" all="Global" items={REGION_FILTERS} value={region} onChange={onRegion} />
        </div>
      </div>
      <div className="flex min-w-0 items-center gap-3">
        <span className="w-14 shrink-0 text-xs text-faint">Topic</span>
        <div className="scrollbar-none -mr-1 min-w-0 overflow-x-auto pr-1">
          <Options label="Topic" all="All topics" items={TOPIC_FILTERS} value={topic} onChange={onTopic} />
        </div>
      </div>
    </>
  );

  return (
    <>
      <div className="hidden space-y-2 border-y border-line py-3 md:block">{rows}</div>

      <div className="flex items-center gap-2 md:hidden">
        <button type="button" className="btn" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <SlidersHorizontal className="h-4 w-4" /> Filters
          {active > 0 && <span className="rounded bg-signal px-1.5 text-2xs font-semibold tabular-nums text-white">{active}</span>}
        </button>
        {active > 0 && (
          <button type="button" className="text-xs text-muted underline-offset-2 hover:underline" onClick={onClear}>
            Clear
          </button>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Filter stories">
          <button type="button" aria-label="Close filters" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-lg border-t border-line bg-bg p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="headline text-lg">Filter stories</h2>
              <button ref={closeRef} type="button" className="rounded p-1.5 text-muted hover:bg-raised hover:text-ink" onClick={() => setOpen(false)} aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-2 text-xs text-faint">Region</p>
            <Options label="Region" all="Global" items={REGION_FILTERS} value={region} onChange={onRegion} />
            <p className="mb-2 mt-5 text-xs text-faint">Topic</p>
            <Options label="Topic" all="All topics" items={TOPIC_FILTERS} value={topic} onChange={onTopic} />
            <div className="mt-6 flex gap-2">
              <button type="button" className="btn flex-1 justify-center" onClick={onClear}>Clear</button>
              <button type="button" className="btn-primary flex-1 justify-center" onClick={() => setOpen(false)}>Show stories</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
