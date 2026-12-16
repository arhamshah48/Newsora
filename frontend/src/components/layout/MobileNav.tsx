"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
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
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Primary">
      <ul className="grid grid-cols-5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined}
                    className={clsx("flex flex-col items-center gap-0.5 py-2 text-[0.68rem]", active ? "text-accent" : "text-muted")}>
                <Icon className="h-5 w-5" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
