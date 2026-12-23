"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { Newspaper, UserRound } from "lucide-react";

type Part = "app" | "developer";
const PARTS: { id: Part; label: string; hint: string; icon: typeof Newspaper }[] = [
  { id: "app", label: "The app", hint: "What Newsora does and where its news comes from", icon: Newspaper },
  { id: "developer", label: "The developer", hint: "Arham Shah: background, experience and skills", icon: UserRound },
];

/**
 * The About page in two halves. The address keeps the half (#developer), so the byline under the logo can link
 * straight to it and the back button works.
 */
export default function AboutTabs({ app, developer }: { app: ReactNode; developer: ReactNode }) {
  const [part, setPart] = useState<Part>("app");
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sync = () => setPart(window.location.hash === "#developer" ? "developer" : "app");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const pick = (p: Part, scroll = false) => {
    if (p === part) return;
    setPart(p);
    window.history.pushState(null, "", p === "developer" ? "#developer" : window.location.pathname);
    if (scroll) top.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <div ref={top} className="scroll-mt-20">
      <div role="tablist" aria-label="About" className="mb-8 grid grid-cols-2 gap-1.5 rounded-2xl border border-line bg-raised/60 p-1.5">
        {PARTS.map(({ id, label, hint, icon: Icon }) => (
          <button key={id} id={`about-tab-${id}`} role="tab" aria-selected={part === id} aria-controls={`about-${id}`}
                  onClick={() => pick(id)}
                  className={clsx("press flex min-h-14 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors sm:px-4",
                    part === id ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}>
            <span className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors",
              part === id ? "bg-brand text-white" : "bg-surface text-muted")}>
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{label}</span>
              <span className="hidden text-xs text-muted sm:block">{hint}</span>
            </span>
          </button>
        ))}
      </div>
      {PARTS.map(({ id }) => (
        <div key={id} id={`about-${id}`} role="tabpanel" aria-labelledby={`about-tab-${id}`} hidden={part !== id} className="animate-riseIn">
          {id === "app" ? app : developer}
          <div className="mx-auto mt-16 max-w-3xl border-t border-line pt-6">
            {id === "app" ? (
              <button type="button" onClick={() => pick("developer", true)} className="group flex w-full items-center justify-between gap-3 text-left">
                <span><span className="block text-xs text-faint">Next</span><span className="headline text-xl text-ink group-hover:text-accent">About the developer</span></span>
                <span aria-hidden className="text-2xl text-faint transition-transform group-hover:translate-x-1">→</span>
              </button>
            ) : (
              <button type="button" onClick={() => pick("app", true)} className="group flex w-full items-center gap-3 text-left">
                <span aria-hidden className="text-2xl text-faint transition-transform group-hover:-translate-x-1">←</span>
                <span><span className="block text-xs text-faint">Back to</span><span className="headline text-xl text-ink group-hover:text-accent">About the app</span></span>
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
