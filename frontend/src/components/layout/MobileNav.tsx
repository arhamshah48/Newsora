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

export default function MobileNav() {
  const path = usePathname() || "/";
  const on = useLinkOn();
  const items = ITEMS.filter((i) => on(i.href));
  const activeIndex = items.findIndex(({ href }) => (href === "/" ? path === "/" : path.startsWith(href)));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Primary">
      {/* One indicator that slides to the active tab. */}
      <span aria-hidden className={clsx("absolute top-0 h-0.5 transition-[transform,opacity] duration-300 ease-out", activeIndex < 0 && "opacity-0")}
            style={{ width: `${100 / items.length}%`, transform: `translateX(${Math.max(0, activeIndex) * 100}%)` }}>
        <span className="mx-auto block h-full w-10 bg-brand" />
      </span>
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined}
                    className={clsx("press flex flex-col items-center gap-0.5 py-1.5 text-[0.68rem] transition-colors", active ? "text-accent" : "text-muted")}>
                <span className="flex h-7 w-12 items-center justify-center">
                  <Icon className="h-5 w-5" aria-hidden />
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
