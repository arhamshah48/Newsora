"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import type { SummaryType } from "@/lib/types";
import { catStyle } from "@/lib/taxonomy";
import CountUp from "@/components/ui/CountUp";

/** A thin bar along the top of the window that fills as the reader scrolls through the page. */
export function ReadingProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(draw); };
    draw();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(frame); };
  }, []);
  return <div ref={bar} aria-hidden className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left scale-x-0 bg-signal" />;
}

/** Back to wherever the reader came from; the news page when they arrived by link. */
export function BackLink() {
  const router = useRouter();
  return (
    <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/news"))}
            className="press group mb-4 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface py-1 pl-2 pr-3 text-xs font-medium text-muted hover:text-ink">
      <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden /> Back
    </button>
  );
}

const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

/** A round badge with a publisher's initials, tinted by its name so each outlet keeps one colour. */
export function PublisherMark({ name, size = "md", className }: { name: string; size?: "sm" | "md"; className?: string }) {
  const words = name.replace(/^the\s+/i, "").split(/[\s-]+/).filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase();
  return (
    <span aria-hidden className={clsx("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-bg",
      size === "sm" ? "h-6 w-6 text-[9px]" : "h-9 w-9 text-xs", className)}
          style={{ background: `hsl(${hue(name)} 45% 42%)` }}>
      {initials}
    </span>
  );
}

/** The summary as the page's opening paragraph, in a panel edged with the category colour. */
export function Gist({ text, type, category, children }: { text: string | null | undefined; type: SummaryType; category?: string | null; children?: ReactNode }) {
  if (!text) return null;
  return (
    <section className="cat rise relative overflow-hidden rounded-2xl border border-line bg-surface p-5 md:p-6" style={{ ...catStyle(category), ["--i" as string]: 1 }}>
      <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: "var(--c)" }} />
      <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted">
        {type === "AI" ? <><Sparkles className="h-3.5 w-3.5 cat-text" aria-hidden /> Summary of the reports</> : "In brief, from the publisher"}
      </p>
      <p className="font-display text-[1.15rem] leading-[1.65] text-ink md:text-[1.25rem]">{text}</p>
      {children}
    </section>
  );
}

/** How many outlets are reporting this, with their marks overlapping and the full list below. */
export function CoverageCard({ publishers }: { publishers: string[] }) {
  return (
    <div className="rise rounded-2xl border border-line bg-surface p-4" style={{ ["--i" as string]: 2 }}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-display text-3xl font-semibold leading-none text-ink"><CountUp value={publishers.length} /></p>
          <p className="mt-1 text-xs text-muted">{publishers.length === 1 ? "outlet reporting this" : "outlets reporting this"}</p>
        </div>
        <div className="flex -space-x-2">
          {publishers.slice(0, 4).map((p) => <PublisherMark key={p} name={p} />)}
          {publishers.length > 4 && (
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-raised text-[11px] font-medium text-muted ring-2 ring-bg">
              +{publishers.length - 4}
            </span>
          )}
        </div>
      </div>
      <ul className="mt-4 space-y-1.5 border-t border-line pt-3">
        {publishers.map((p) => (
          <li key={p} className="flex items-center gap-2.5 text-sm text-muted"><PublisherMark name={p} size="sm" />{p}</li>
        ))}
      </ul>
    </div>
  );
}

/** A card that links an article to the story it belongs to. */
export function StoryLink({ href, headline, sources, category }: { href: string; headline: string; sources: number; category?: string | null }) {
  return (
    <Link href={href} style={catStyle(category)}
          className="cat group mt-6 flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-faint">
      <span aria-hidden className="h-12 w-1 shrink-0 rounded-full" style={{ background: "var(--c)" }} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted">Part of the story{sources > 1 ? `, covered by ${sources} outlets` : ""}</span>
        <span className="mt-0.5 block font-display text-[1.05rem] font-semibold leading-snug text-ink">{headline}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
    </Link>
  );
}
