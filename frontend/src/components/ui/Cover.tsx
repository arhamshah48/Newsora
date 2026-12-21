import clsx from "clsx";
import { Newspaper } from "lucide-react";
import { CATEGORY_NAV } from "@/components/layout/nav";
import { catStyle } from "@/lib/taxonomy";

const ICONS = Object.fromEntries(CATEGORY_NAV.map((n) => [n.href.split("/").pop()!, n.icon]));

/**
 * Picture for a story that has no photo of its own: its category's colour and icon over a faint
 * globe grid, with the publisher's name. Made here, so it never borrows anyone's image.
 */
export default function Cover({ category, label, className }: { category?: string | null; label?: string | null; className?: string }) {
  const Icon = (category && ICONS[category]) || Newspaper;
  return (
    <div aria-hidden style={catStyle(category)} className={clsx("cat cover relative overflow-hidden", className)}>
      <svg className="absolute inset-0 h-full w-full text-[var(--c)] opacity-[.16]" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth=".6">
        <circle cx="128" cy="62" r="46" />
        <ellipse cx="128" cy="62" rx="20" ry="46" />
        <ellipse cx="128" cy="62" rx="46" ry="16" />
        <path d="M82 62h92M128 16v92" />
      </svg>
      <Icon className="cover-icon absolute right-[14%] top-1/2 h-[38%] w-auto -translate-y-1/2 text-[var(--c)] opacity-70" strokeWidth={1.4} />
      {label && <span className="absolute bottom-2.5 left-3 max-w-[60%] truncate text-[11px] font-semibold text-ink/70">{label}</span>}
    </div>
  );
}
