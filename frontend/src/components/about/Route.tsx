"use client";

import { useEffect, useRef } from "react";
import { KINDS } from "@/components/dashboard/kinds";
import type { Stop } from "@/content/about";

const fmtDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });
// Each day takes the next colour from the live map's legend.
const color = (i: number) => KINDS[(i + 1) % KINDS.length].color;

/** The build, one stop per day, drawn like a driving route; each leg fills in as it scrolls into view. */
export default function Route({ stops }: { stops: Stop[] }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const segs = list.current?.querySelectorAll<HTMLElement>(".route-seg");
    if (!segs?.length) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-drawn"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -25% 0px" });
    segs.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);
  return (
    <ol ref={list} className="mt-8">
      {stops.map((s, i) => {
        const last = i === stops.length - 1;
        const c = color(i);
        return (
          <li key={s.date} className="relative grid grid-cols-[32px_1fr] gap-x-5 pb-10 last:pb-0">
            {!last && (
              <span className="route-seg absolute bottom-0 left-[13px] top-5 w-1.5 rounded-full" aria-hidden
                    style={{ background: `linear-gradient(${c}, ${color(i + 1)})` }} />
            )}
            <span className="relative z-10 mt-0.5 flex h-8 w-8 items-center justify-center" aria-hidden>
              {last && <span className="absolute inset-0 rounded-full motion-safe:animate-ping" style={{ background: c, opacity: 0.35 }} />}
              <span className="relative h-5 w-5 rounded-full border-4 bg-surface" style={{ borderColor: c }} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold" style={{ color: c }}>
                <time dateTime={s.date}>{fmtDate(s.date)}</time>{last ? " · today" : ""}
              </p>
              <h3 className="headline mt-0.5 text-xl">{s.title}</h3>
              <ul className="mt-2 space-y-1.5 text-sm text-muted">
                {s.items.map((t) => (
                  <li key={t} className="flex gap-2"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: c }} aria-hidden />{t}</li>
                ))}
              </ul>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
