"use client";

import clsx from "clsx";

/** Segmented control: one choice, with a highlight that slides to it. */
export default function Segmented<V extends number | string>({ value, onChange, options, label }: {
  value: V; onChange: (v: V) => void; options: { value: V; label: string }[]; label: string;
}) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="radiogroup" aria-label={label} className="relative grid rounded-xl bg-raised p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span aria-hidden className="absolute bottom-1 top-1 rounded-lg bg-surface shadow-sm transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `calc((100% - 8px) / ${options.length})`, left: 4, transform: `translateX(${i * 100}%)` }} />
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
                className={clsx("relative h-8 rounded-lg px-1 text-xs font-medium transition-colors", o.value === value ? "text-ink" : "text-muted hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
