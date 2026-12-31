"use client";

import { catStyle } from "@/lib/taxonomy";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useState, type ReactNode } from "react";
import { LogIn, LogOut, PanelLeftClose, PanelLeftOpen, SlidersHorizontal } from "lucide-react";
import CountryEditor, { useCountrySave } from "./CountryEditor";
import Logo from "@/components/ui/Logo";
import { usePrefs } from "@/lib/storage";
import { useAuth } from "@/lib/officeStore";
import { flag } from "@/lib/format";
import { ADMIN_NAV, CATEGORY_NAV, EXTRA_NAV, type NavItem as Item } from "./nav";
import { useMainNav, useRegionNav } from "./useMainNav";
import { useIsAdmin, useLinkOn } from "@/lib/useFeatures";

function NavGroup({ title, items, collapsed, path, action, note }:
  { title?: string; items: Item[]; collapsed: boolean; path: string; action?: ReactNode; note?: string | null }) {
  return (
    <div className="py-2">
      {title && !collapsed && (
        <div className="flex items-center justify-between px-3 pb-1.5 pt-2">
          <p className="eyebrow text-faint">{title}</p>
          {action}
        </div>
      )}
      {note && !collapsed && <p className="px-3 pb-1.5 text-[11px] leading-snug text-developing" role="alert">{note}</p>}
      {title && collapsed && <div className="mx-3 my-2 border-t border-line" />}
      <ul className="space-y-0.5">
        {items.map(({ href, label, icon: Icon, flag: country }) => {
          const active = href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
          const cat = href.startsWith("/category/") ? href.slice(10) : null;
          return (
            <li key={href}>
              <Link
                href={href}
                title={collapsed ? label : undefined}
                aria-current={active ? "page" : undefined}
                style={cat ? catStyle(cat) : undefined}
                className={clsx(
                  "group relative flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[0.84rem] transition-colors", cat && "cat",
                  active ? "bg-raised font-medium text-ink" : "text-muted hover:bg-raised/60 hover:text-ink",
                  collapsed && "justify-center px-0",
                )}
              >
                {active && <span aria-hidden className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-brand" />}
                {country
                  ? <span className="flex h-4 w-4 shrink-0 items-center justify-center text-[15px] leading-none" aria-hidden>{flag(country)}</span>
                  : <Icon className={clsx("h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110", cat ? "cat-text" : active ? "text-accent" : "text-faint group-hover:text-muted")} aria-hidden />}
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
  const { configured, signedIn, logout } = useAuth();
  const on = useLinkOn();
  const admin = useIsAdmin();
  const keep = (items: Item[]) => items.filter((i) => on(i.href));
  const regions = keep(useRegionNav());
  const main = keep(useMainNav().filter((i) => !i.signedIn || signedIn));
  const you = keep(admin ? [...EXTRA_NAV, ADMIN_NAV] : EXTRA_NAV);
  const [editing, setEditing] = useState(false);
  const countrySave = useCountrySave();
  return (
    <aside
      className={clsx(
        "sticky top-0 hidden h-screen shrink-0 flex-col overflow-hidden border-r border-line bg-bg lg:flex",
        collapsed ? "w-[64px]" : "w-[236px]",
      )}
      aria-label="Main navigation"
    >
      {/* Nothing scrolls under the sidebar, so soft brand-coloured glows sit behind its glass for it to frost. */}
      <span aria-hidden className="sidebar-glow pointer-events-none absolute inset-0" />
      <span aria-hidden className="glass-bar pointer-events-none absolute inset-0" />
      <div className={clsx("relative flex h-14 items-center border-b border-line", collapsed ? "justify-center" : "justify-between px-4")}>
        <Logo compact={collapsed} />
        {!collapsed && (
          <button onClick={() => update({ sidebarCollapsed: true })} className="rounded p-1 text-faint hover:text-ink" aria-label="Collapse sidebar">
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>
      <nav className="scrollbar-none relative flex-1 overflow-y-auto px-2 pb-4">
        <NavGroup items={main} collapsed={collapsed} path={path} />
        <NavGroup title="Categories" items={keep(CATEGORY_NAV)} collapsed={collapsed} path={path} />
        <NavGroup title="Regions" items={regions} collapsed={collapsed} path={path} note={countrySave.error}
                  action={signedIn && (
                    <button onClick={() => { countrySave.clear(); setEditing(true); }} title="Change your countries"
                            className="-mr-1 rounded p-1 text-faint hover:bg-raised hover:text-ink" aria-label="Change your countries">
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                    </button>
                  )} />
        <NavGroup title="You" items={you} collapsed={collapsed} path={path} />
      </nav>
      {configured && (
        <div className="relative border-t border-line px-2 py-2">
          {signedIn ? (
            <button onClick={() => logout.mutate()} title={collapsed ? "Sign out" : undefined}
                    className={clsx("flex w-full items-center gap-2.5 rounded-md px-3 py-1.5 text-[0.84rem] text-muted hover:bg-raised/60 hover:text-ink", collapsed && "justify-center px-0")}>
              <LogOut className="h-4 w-4 shrink-0 text-faint" aria-hidden />{!collapsed && "Sign out"}
            </button>
          ) : (
            <Link href={`/signin?next=${encodeURIComponent(path)}`} title={collapsed ? "Sign in" : undefined}
                  className={clsx("flex items-center gap-2.5 rounded-md px-3 py-1.5 text-[0.84rem] text-muted hover:bg-raised/60 hover:text-ink", collapsed && "justify-center px-0")}>
              <LogIn className="h-4 w-4 shrink-0 text-faint" aria-hidden />{!collapsed && "Sign in"}
            </Link>
          )}
        </div>
      )}
      {collapsed && (
        <button onClick={() => update({ sidebarCollapsed: false })} className="relative flex h-10 items-center justify-center border-t border-line text-faint hover:text-ink" aria-label="Expand sidebar">
          <PanelLeftOpen className="h-4 w-4" />
        </button>
      )}
      {editing && <CountryEditor onClose={() => setEditing(false)} onSave={countrySave.save} />}
    </aside>
  );
}
