"use client";

import Link from "next/link";
import { Info, LogIn, LogOut } from "lucide-react";
import { useAuth } from "@/lib/officeStore";
import { flag } from "@/lib/format";
import { CATEGORY_NAV, EXTRA_NAV, MAIN_NAV, REGION_NAV, type NavItem } from "./nav";

const tile = "flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2.5 text-sm text-ink hover:border-accent";

/** The mobile "More" menu: every section, with signed-in pages and the sign-in link depending on the session. */
export default function MoreLinks() {
  const { configured, admin, logout } = useAuth();
  const groups: { title: string; items: NavItem[] }[] = [
    { title: "Browse", items: MAIN_NAV.filter((i) => !i.signedIn || admin) },
    { title: "Categories", items: CATEGORY_NAV },
    { title: "Regions", items: REGION_NAV },
    { title: "You", items: [...EXTRA_NAV, { href: "/about", label: "About & sources", icon: Info }] },
  ];
  return (
    <div className="space-y-8">
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="eyebrow mb-2">{g.title}</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {g.items.map(({ href, label, icon: Icon, flag: country }) => (
              <li key={href}>
                <Link href={href} className={tile}>{country ? <span className="flex h-4 w-4 items-center justify-center text-[15px] leading-none" aria-hidden>{flag(country)}</span> : <Icon className="h-4 w-4 text-muted" aria-hidden />}{label}</Link>
              </li>
            ))}
            {g.title === "You" && configured && (
              <li>
                {admin ? (
                  <button onClick={() => logout.mutate()} className={`${tile} w-full`}><LogOut className="h-4 w-4 text-muted" aria-hidden />Sign out</button>
                ) : (
                  <Link href="/signin?next=/more" className={tile}><LogIn className="h-4 w-4 text-muted" aria-hidden />Sign in</Link>
                )}
              </li>
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}
