"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Logo from "@/components/ui/Logo";
import { usePrefs } from "@/lib/storage";
import { catStyle } from "@/lib/taxonomy";
import { CATEGORY_NAV, EXTRA_NAV, MAIN_NAV, REGION_NAV } from "./nav";

type Item = (typeof MAIN_NAV)[number];

function NavGroup({ title, items, collapsed, path }: { title?: string; items: Item[]; collapsed: boolean; path: string }) {
  return (
    <div className="py-2">
      {title && !collapsed && <p className="eyebrow px-3 pb-1.5 pt-2 text-faint">{title}</p>}
      {title && collapsed && <div className="mx-3 my-2 border-t border-line" />}
      <ul className="space-y-0.5">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
          return (
            <li key={href} className="cat" style={href.startsWith("/category/") ? catStyle(href.slice(10)) : undefined}>
              <Link
                href={href}
                title={collapsed ? label : undefined}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "group relative flex items-center gap-2.5 rounded-md px-3 py-1.5 text-[0.84rem] transition-colors",
                  active ? "bg-raised font-medium text-ink" : "text-muted hover:bg-raised/60 hover:text-ink",
                  collapsed && "justify-center px-0",
                )}
              >
                {active && <span aria-hidden className="absolute inset-y-1 left-0 w-[3px] animate-popIn rounded-full bg-gradient-to-b from-sky-400 via-indigo-400 to-fuchsia-400" />}
                <Icon className={clsx("h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110",
                  href.startsWith("/category/") ? "cat-text" : active && "text-accent")} aria-hidden />
                {!collapsed && <span className="truncate">{label}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function Sidebar() {
  const path = usePathname() || "/";
  const { prefs, update } = usePrefs();
  const collapsed = prefs.sidebarCollapsed;
  return (
    <aside
      className={clsx(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-bg lg:flex",
        collapsed ? "w-[64px]" : "w-[236px]",
      )}
      aria-label="Main navigation"
    >
      <div className={clsx("flex h-14 items-center border-b border-line", collapsed ? "justify-center" : "justify-between px-4")}>
        <Logo compact={collapsed} />
        {!collapsed && (
          <button onClick={() => update({ sidebarCollapsed: true })} className="rounded p-1 text-faint hover:text-ink" aria-label="Collapse sidebar">
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>
      <nav className="scrollbar-none flex-1 overflow-y-auto px-2 pb-4">
        <NavGroup items={MAIN_NAV} collapsed={collapsed} path={path} />
        <NavGroup title="Categories" items={CATEGORY_NAV} collapsed={collapsed} path={path} />
        <NavGroup title="Regions" items={REGION_NAV} collapsed={collapsed} path={path} />
        <NavGroup title="You" items={EXTRA_NAV} collapsed={collapsed} path={path} />
      </nav>
      {collapsed && (
        <button onClick={() => update({ sidebarCollapsed: false })} className="flex h-10 items-center justify-center border-t border-line text-faint hover:text-ink" aria-label="Expand sidebar">
          <PanelLeftOpen className="h-4 w-4" />
        </button>
      )}
    </aside>
  );
}
