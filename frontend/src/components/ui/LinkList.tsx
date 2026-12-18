import Link from "next/link";
import clsx from "clsx";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { flag } from "@/lib/format";

export interface LinkListItem {
  href?: string;
  onClick?: () => void;
  label: string;
  icon?: LucideIcon;
  /** ISO country code: shows that country's flag in place of the icon. */
  country?: string;
  /** Short trailing detail, such as a count. */
  meta?: string;
  key?: string;
}

/**
 * The app's one list style for navigation: a bordered box of one-line rows at one height, with hairline dividers.
 * One column on phones; `columns={2}` splits it into two from tablet width up.
 */
export default function LinkList({ items, columns = 1, className }: { items: LinkListItem[]; columns?: 1 | 2; className?: string }) {
  const row = "flex h-12 w-full items-center gap-3 px-4 text-left text-[15px] text-ink transition-colors hover:bg-raised";
  return (
    <div className={clsx("overflow-hidden rounded-md border border-line bg-surface", className)}>
      {/* -mb-px hides the last row's divider inside the box. */}
      <ul className={clsx("-mb-px grid grid-cols-1", columns === 2 && "sm:grid-cols-2")}>
        {items.map((it) => {
          const body = (
            <>
              {it.country
                ? <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[16px] leading-none" aria-hidden>{flag(it.country)}</span>
                : it.icon ? <it.icon className="h-[18px] w-[18px] shrink-0 text-muted" aria-hidden /> : null}
              <span className="min-w-0 flex-1 truncate">{it.label}</span>
              {it.meta && <span className="shrink-0 text-xs tabular-nums text-faint">{it.meta}</span>}
              <ChevronRight className="h-4 w-4 shrink-0 text-faint" aria-hidden />
            </>
          );
          return (
            <li key={it.key ?? it.href ?? it.label} className={clsx("border-b border-line", columns === 2 && "sm:odd:border-r")}>
              {it.href
                ? <Link href={it.href} className={row}>{body}</Link>
                : <button type="button" onClick={it.onClick} className={row}>{body}</button>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
