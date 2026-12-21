"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { Check, ChevronDown, Search } from "lucide-react";

export interface Option<V extends string | number> { value: V; label: string; hint?: string; icon?: ReactNode }

/**
 * The app's dropdown: a button that opens a list of choices in a floating panel.
 * Keyboard: arrows/Home/End move, Enter or Space picks, Escape closes, typing a letter jumps
 * (or filters, when `searchable`). Screen readers get a listbox with the chosen option marked.
 */
export default function Select<V extends string | number>({
  value, onChange, options, size = "md", id, label, disabled = false, searchable = false,
  placeholder = "Choose…", className, icon, block = false,
}: {
  value: V; onChange: (v: V) => void; options: Option<V>[];
  size?: "sm" | "md"; id?: string;
  /** Accessible name when no <label htmlFor> points at this. */
  label?: string;
  disabled?: boolean; searchable?: boolean; placeholder?: string; className?: string;
  /** Shown before the chosen label. */
  icon?: ReactNode;
  /** Stretch to the container's width. */
  block?: boolean;
}) {
  const auto = useId();
  const btnId = id ?? `sel-${auto}`;
  const listId = `${btnId}-list`;
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const typed = useRef({ text: "", at: 0 });

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);
  const current = options.find((o) => o.value === value);

  const place = useCallback(() => {
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom, above = r.top;
    const up = below < 280 && above > below;
    setPos({ top: up ? r.top - 6 : r.bottom + 6, left: Math.min(r.left, window.innerWidth - Math.max(r.width, 200) - 8), width: r.width, up });
  }, []);

  const show = () => {
    if (disabled) return;
    place(); setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const close = (refocus = true) => { setOpen(false); if (refocus) trigger.current?.focus(); };
  const pick = (o: Option<V> | undefined) => { if (!o) return; if (o.value !== value) onChange(o.value); close(); };

  useLayoutEffect(() => { if (open) (searchable ? search.current : list.current)?.focus({ preventScroll: true }); }, [open, searchable]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!trigger.current?.contains(t) && !list.current?.parentElement?.contains(t)) close(false);
    };
    const move = () => place();
    document.addEventListener("pointerdown", away);
    window.addEventListener("resize", move);
    window.addEventListener("scroll", move, true);
    return () => { document.removeEventListener("pointerdown", away); window.removeEventListener("resize", move); window.removeEventListener("scroll", move, true); };
  }, [open, place]);
  // Keep the highlighted option in view.
  useEffect(() => { if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active, open]);
  useEffect(() => { setActive(0); }, [query]);

  const onListKey = (e: React.KeyboardEvent) => {
    const last = shown.length - 1;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(last, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(last); }
    else if (e.key === "Enter" || (e.key === " " && !searchable)) { e.preventDefault(); pick(shown[active]); }
    else if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "Tab") close(false);
    else if (!searchable && e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      // Type-ahead: jump to the first option starting with what was typed in the last second.
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 900 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const i = shown.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  };

  const h = size === "sm" ? "h-8 text-xs px-2.5 gap-1.5" : "h-10 text-sm px-3 gap-2";
  return (
    <>
      <button ref={trigger} id={btnId} type="button" disabled={disabled}
              aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined} aria-label={label}
              onClick={() => (open ? close() : show())}
              onKeyDown={(e) => { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); show(); } }}
              className={clsx("sel-trigger inline-flex min-w-0 items-center rounded-lg border bg-surface text-left text-ink transition-colors",
                "border-line hover:border-faint focus-visible:border-signal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/20",
                "disabled:cursor-not-allowed disabled:opacity-50", open && "border-signal ring-2 ring-signal/20", block && "w-full", h, className)}>
        {icon && <span className="shrink-0 text-muted">{icon}</span>}
        {current?.icon && <span className="shrink-0">{current.icon}</span>}
        <span className={clsx("min-w-0 flex-1 truncate", !current && "text-faint")}>{current?.label ?? placeholder}</span>
        <ChevronDown aria-hidden className={clsx("shrink-0 text-faint transition-transform duration-200", size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4", open && "rotate-180")} />
      </button>
      {open && pos && createPortal(
        <div className={clsx("sel-panel fixed z-[70] overflow-hidden rounded-xl border border-line bg-surface shadow-[0_16px_40px_-12px_rgb(0_0_0/.35)]", pos.up && "sel-up")}
             style={{ left: pos.left, minWidth: Math.max(pos.width, 180), maxWidth: "min(92vw, 360px)",
                      ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }) }}>
          {searchable && (
            <div className="relative border-b border-line p-1.5">
              <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <input ref={search} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onListKey}
                     placeholder="Type to search" aria-label="Search the list" aria-controls={listId}
                     aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
                     className="h-8 w-full rounded-lg bg-raised pl-8 pr-2 text-sm text-ink outline-none placeholder:text-faint" />
            </div>
          )}
          <ul ref={list} id={listId} role="listbox" tabIndex={-1} aria-labelledby={btnId} onKeyDown={onListKey}
              aria-activedescendant={!searchable && shown[active] ? `${listId}-${active}` : undefined}
              className="max-h-[272px] overflow-y-auto p-1 outline-none">
            {shown.length === 0 && <li className="px-3 py-2 text-sm text-faint">No matches</li>}
            {shown.map((o, i) => {
              const sel = o.value === value;
              return (
                <li key={String(o.value)} id={`${listId}-${i}`} data-i={i} role="option" aria-selected={sel}
                    onPointerMove={() => setActive(i)} onClick={() => pick(o)}
                    className={clsx("flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm",
                      i === active ? "bg-raised text-ink" : "text-ink/90", sel && "font-medium")}>
                  {o.icon && <span className="shrink-0">{o.icon}</span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.label}</span>
                    {o.hint && <span className="block truncate text-[11px] text-faint">{o.hint}</span>}
                  </span>
                  <Check aria-hidden className={clsx("h-4 w-4 shrink-0 text-signal", !sel && "invisible")} />
                </li>
              );
            })}
          </ul>
        </div>,
        document.body,
      )}
    </>
  );
}
