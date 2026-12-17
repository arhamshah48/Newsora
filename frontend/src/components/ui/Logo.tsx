import Link from "next/link";
import clsx from "clsx";
import { SYMBOL_DIAGONAL, SYMBOL_STEMS, WORDMARK_HEIGHT, WORDMARK_PATH, WORDMARK_TRANSFORM, WORDMARK_WIDTH } from "./brandPaths";

/*
 * Newsora logo components. The artwork comes from tools/brand/generate.py (public/brand has the SVG/PNG files).
 * The stems and wordmark take the theme's ink colour (navy on light, white on dark); the diagonal is always
 * Electric Blue. Sizes are set by the caller through className (height), so the logo scales with its slot.
 */

/** The standalone N symbol. */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={clsx("shrink-0", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <path d={SYMBOL_STEMS} className="fill-ink" />
      <path d={SYMBOL_DIAGONAL} className="fill-brand" />
    </svg>
  );
}

/** The NEWSORA wordmark on its own. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${WORDMARK_WIDTH} ${WORDMARK_HEIGHT}`} className={clsx("shrink-0", className)} aria-hidden>
      <path d={WORDMARK_PATH} transform={WORDMARK_TRANSFORM} className="fill-ink" />
    </svg>
  );
}

/** The horizontal logo (symbol + wordmark) linking home; `compact` shows the symbol only. */
export default function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" aria-label="Newsora home" className={clsx("inline-flex items-center gap-2.5 select-none", className)}>
      <LogoMark className="h-7 w-7" />
      {!compact && <Wordmark className="h-[13px] w-auto" />}
    </Link>
  );
}
