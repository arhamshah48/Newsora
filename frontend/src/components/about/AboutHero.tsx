"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { KINDS } from "@/components/dashboard/kinds";

interface AboutNumbers { incidents: number; healthy: number; total: number; articles: number; countries: number; rated: number }

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts up to `to` once, when first shown. Straight to the number when the reader prefers less motion. */
function Count({ to }: { to: number }) {
  const [v, setV] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (reduced()) { setV(to); return; }
    const t0 = performance.now(), dur = 1400;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{v.toLocaleString("en-CA")}</>;
}

// Three tilted orbits around the globe; each incident colour rides one of them.
const ORBITS = [
  { rx: 168, ry: 52, tilt: -18, dur: 14 },
  { rx: 150, ry: 70, tilt: 24, dur: 19 },
  { rx: 186, ry: 38, tilt: 4, dur: 23 },
];
const ellipse = (rx: number, ry: number) => `M ${-rx} 0 a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0`;

/**
 * The About page's opening: the Newsora globe drawn on a night map, with the six incident colours from the live map
 * travelling its orbits, and the site's real numbers counting up beside it.
 */
export default function AboutHero() {
  const [motion, setMotion] = useState(false);
  useEffect(() => setMotion(!reduced()), []);
  const q = useQuery({
    queryKey: ["about-numbers"], staleTime: 60_000,
    queryFn: async () => {
      const res = await fetch("/api/about", { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("about");
      return (await res.json()) as AboutNumbers;
    },
  });
  const n = q.data;
  const stats = n ? [
    { value: n.incidents, label: "live incidents on the map", color: KINDS[1].color },
    { value: n.rated, label: `rated news brands in ${n.countries} countries`, color: KINDS[2].color },
    { value: n.healthy, label: `of ${n.total} sources answering now`, color: KINDS[3].color },
    { value: n.articles, label: "stories in the archive", color: KINDS[0].color },
  ] : [];

  return (
    <section aria-labelledby="about-title" className="about-night relative isolate overflow-hidden rounded-2xl px-6 py-10 text-white md:px-10 md:py-14">
      <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="relative z-10">
          <h1 id="about-title" className="font-display text-[2.4rem] font-semibold leading-[1.05] tracking-tight md:text-[3.4rem]">
            A newsroom on a map.
          </h1>
          <p className="mt-4 max-w-xl text-[1.02rem] leading-relaxed text-white/75">
            Newsora gathers headlines from the publishers each country reads and trusts most, and live incidents from the agencies that
            respond to them. Then it puts both where they happen.
          </p>
          <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 sm:max-w-lg" aria-live="polite">
            {n ? stats.map((s) => (
              <li key={s.label} className="border-l-2 pl-3" style={{ borderColor: s.color }}>
                <span className="block font-display text-3xl font-semibold tabular-nums"><Count to={s.value} /></span>
                <span className="mt-0.5 block text-xs leading-snug text-white/65">{s.label}</span>
              </li>
            )) : Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="h-12 animate-pulse rounded bg-white/10" aria-hidden />
            ))}
          </ul>
        </div>

        <div className="relative mx-auto aspect-square w-full max-w-[380px]" aria-hidden>
          <svg viewBox="-200 -200 400 400" className="h-full w-full overflow-visible">
            <defs>
              <radialGradient id="about-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(-30 -40) scale(170)">
                <stop offset="0" stopColor="rgb(230 81 39)" stopOpacity="0.35" />
                <stop offset="1" stopColor="rgb(230 81 39)" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle r="170" fill="url(#about-glow)" />
            {/* The globe: outline, meridians and parallels draw themselves once. */}
            <g fill="none" stroke="white" className="about-draw">
              <circle r="112" strokeOpacity="0.85" strokeWidth="1.6" pathLength={1} />
              {[34, 70, 100].map((rx) => <ellipse key={rx} rx={rx} ry="112" strokeOpacity="0.28" pathLength={1} />)}
              {[-70, -35, 0, 35, 70].map((y) => {
                const r = Math.sqrt(112 * 112 - y * y);
                return <ellipse key={y} cy={y} rx={r} ry={r * 0.16} strokeOpacity="0.22" pathLength={1} />;
              })}
            </g>
            {ORBITS.map((o, i) => (
              <g key={i} transform={`rotate(${o.tilt})`}>
                <path d={ellipse(o.rx, o.ry)} fill="none" stroke="white" strokeOpacity="0.16" strokeDasharray="2 5" />
                {KINDS.filter((_, k) => k % ORBITS.length === i).map((k, j) => (
                  <g key={k.kind} transform={motion ? undefined
                    : `translate(${(o.rx * Math.cos(j * Math.PI + i * 1.1)).toFixed(1)} ${(o.ry * Math.sin(j * Math.PI + i * 1.1)).toFixed(1)})`}>
                    <circle r="11" fill={k.color} opacity="0.25" className={motion ? "about-ping" : undefined} style={{ animationDelay: `${j * 0.9 + i * 0.4}s` }} />
                    <circle r="5.5" fill={k.color} stroke="white" strokeWidth="1.5" />
                    {motion ? (
                      <animateMotion dur={`${o.dur}s`} repeatCount="indefinite" begin={`${-j * (o.dur / 2) - i * 3}s`} path={ellipse(o.rx, o.ry)} />
                    ) : null}
                  </g>
                ))}
              </g>
            ))}
            <circle cx="96" cy="-60" r="9" fill="rgb(230 81 39)" stroke="white" strokeWidth="2" />
          </svg>
        </div>
      </div>
      <ul className="relative z-10 mt-8 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-white/70" aria-label="Incident colours on the live map">
        {KINDS.map((k) => (
          <li key={k.kind} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: k.color }} />{k.label}</li>
        ))}
      </ul>
    </section>
  );
}
