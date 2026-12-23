import Link from "next/link";
import clsx from "clsx";
import { Layers } from "lucide-react";
import type { StoryStatus } from "@/lib/types";
import { categoryName, catStyle } from "@/lib/taxonomy";
import { flag } from "@/lib/format";

export function StatusBadge({ status, className }: { status: StoryStatus | null | undefined; className?: string }) {
  if (status === "BREAKING") {
    return (
      <span className={clsx("inline-flex items-center gap-1 rounded-sm bg-breaking px-1.5 py-0.5 text-2xs font-bold uppercase tracking-wider text-white", className)}>
        <span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-white" aria-hidden /> Breaking
      </span>
    );
  }
  if (status === "DEVELOPING") {
    return (
      <span className={clsx("inline-flex items-center gap-1 rounded-sm border border-developing/50 px-1.5 py-0.5 text-2xs font-semibold uppercase tracking-wider text-developing", className)}>
        Developing
      </span>
    );
  }
  return null;
}

export function CoverageBadge({ count, className }: { count: number; className?: string }) {
  if (count < 2) return null;
  return (
    <span className={clsx("inline-flex items-center gap-1 text-xs text-muted", className)} title="Number of independent publishers reporting this story">
      <Layers className="h-3.5 w-3.5" aria-hidden /> Covered by {count} sources
    </span>
  );
}

export function CategoryTag({ slug, className }: { slug: string | null | undefined; className?: string }) {
  if (!slug) return null;
  return (
    <Link href={`/category/${slug}`} style={catStyle(slug)} className={clsx("cat cat-pill", className)}>
      {categoryName(slug)}
    </Link>
  );
}

export function CountryTag({ iso, name, className }: { iso: string | null | undefined; name: string | null | undefined; className?: string }) {
  if (!iso || !name) return null;
  return (
    <Link href={`/country/${iso.toLowerCase()}`} className={clsx("tap inline-flex items-center gap-1 text-xs text-muted hover:text-ink", className)}>
      <span aria-hidden>{flag(iso)}</span>{name}
    </Link>
  );
}
