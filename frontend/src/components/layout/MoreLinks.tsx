"use client";

import Link from "next/link";
import { ChevronRight, Info, LogIn, LogOut, type LucideIcon } from "lucide-react";
import { useAuth } from "@/lib/officeStore";
import { flag } from "@/lib/format";
import { CATEGORY_NAV, EXTRA_NAV, MAIN_NAV, REGION_NAV, type NavItem } from "./nav";

/* Every row is one line at one height; one column on phones, two from tablet up. */
const row = "flex h-12 w-full items-center gap-3 px-4 text-left text-[15px] text-ink transition-colors hover:bg-raised";
const cell = "border-b border-line sm:odd:border-r";

function RowContent({ icon: Icon, country, label }: { icon: LucideIcon; country?: string; label: string }) {
  return (
    <>
      {country
        ? <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[16px] leading-none" aria-hidden>{flag(country)}</span>
        : <Icon className="h-[18px] w-[18px] shrink-0 text-muted" aria-hidden />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-faint" aria-hidden />
    </>
  );
}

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
    <div className="space-y-7">
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="eyebrow mb-2 px-1">{g.title}</h2>
          {/* -mb-px hides the last row's divider inside the rounded box. */}
          <div className="overflow-hidden rounded-md border border-line bg-surface">
            <ul className="-mb-px grid grid-cols-1 sm:grid-cols-2">
              {g.items.map(({ href, label, icon, flag: country }) => (
                <li key={href} className={cell}>
                  <Link href={href} className={row}><RowContent icon={icon} country={country} label={label} /></Link>
                </li>
              ))}
              {g.title === "You" && configured && (
                <li className={cell}>
                  {admin ? (
                    <button type="button" onClick={() => logout.mutate()} className={row}><RowContent icon={LogOut} label="Sign out" /></button>
                  ) : (
                    <Link href="/signin?next=/more" className={row}><RowContent icon={LogIn} label="Sign in" /></Link>
                  )}
                </li>
              )}
            </ul>
          </div>
        </section>
      ))}
    </div>
  );
}
