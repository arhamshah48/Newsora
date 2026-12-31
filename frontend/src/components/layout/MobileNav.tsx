"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useLinkOn } from "@/lib/useFeatures";
import { Globe2, Menu, Newspaper, Radar, Search } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Live", icon: Radar },
  { href: "/news", label: "News", icon: Newspaper },
  { href: "/explore", label: "World", icon: Globe2 },
  { href: "/search", label: "Search", icon: Search },
  { href: "/more", label: "More", icon: Menu },
];

/** Phones and tablets: a floating glass tab bar; a drop of glass slides to the active tab. */
export default function MobileNav() {
  const path = usePathname() || "/";
  const on = useLinkOn();
  const items = ITEMS.filter((i) => on(i.href));
  const activeIndex = items.findIndex(({ href }) => (href === "/" ? path === "/" : path.startsWith(href)));
  return (
    <nav className="glass fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+8px)] z-40 rounded-[28px] p-1 lg:hidden" aria-label="Primary">
      <span aria-hidden className={clsx("liquid-drop absolute bottom-1 left-1 top-1 rounded-[22px]", activeIndex < 0 && "opacity-0")}
            style={{ width: `calc((100% - 0.5rem) / ${items.length})`, transform: `translateX(${Math.max(0, activeIndex) * 100}%)` }} />
      <ul className="relative grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined}
                    className={clsx("press flex flex-col items-center gap-0.5 rounded-[22px] py-1.5 text-[0.68rem] transition-colors",
                      active ? "font-medium text-ink" : "text-muted")}>
                <span className="flex h-7 w-12 items-center justify-center">
                  <Icon className={clsx("h-5 w-5", active && "text-brand")} aria-hidden />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
