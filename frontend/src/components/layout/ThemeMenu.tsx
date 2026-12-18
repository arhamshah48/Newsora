"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Check, Palette } from "lucide-react";
import { useTheme } from "@/lib/site";
import { THEMES } from "@/lib/themes";

/** Header theme selector: a small menu of the four themes, each with its swatch. */
export default function ThemeMenu() {
  const { theme, locked, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const current = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  // The admin chose one theme for everyone.
  if (locked) return null;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label={`Theme: ${current.label}`} title="Theme"
              className="press rounded-md p-2 text-muted hover:bg-raised hover:text-ink">
        <Palette className="h-4 w-4" />
      </button>
      {open && (
        <div role="menu" aria-label="Theme" className="absolute right-0 top-10 z-50 w-56 animate-popIn rounded-md border border-line bg-bg p-1 shadow-lg">
          {THEMES.map((t) => (
            <button key={t.id} role="menuitemradio" aria-checked={t.id === theme}
                    onClick={() => { setTheme(t.id); setOpen(false); }}
                    className={clsx("flex w-full items-center gap-2.5 rounded px-2 py-1.5 text-left text-sm hover:bg-raised", t.id === theme ? "text-ink" : "text-muted")}>
              <span className="flex shrink-0 overflow-hidden rounded-sm border border-line" aria-hidden>
                {t.swatch.map((c) => <span key={c} className="h-4 w-2.5" style={{ background: c }} />)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block leading-tight">{t.label}</span>
                <span className="block text-2xs text-faint">{t.hint}</span>
              </span>
              {t.id === theme && <Check className="h-3.5 w-3.5 shrink-0 text-signal" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
