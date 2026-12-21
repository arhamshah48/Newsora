"use client";

import { useState } from "react";
import { Info, LogIn, LogOut, SlidersHorizontal } from "lucide-react";
import CountryEditor, { useCountrySave } from "./CountryEditor";
import { useAuth } from "@/lib/officeStore";
import { useIsAdmin, useLinkOn } from "@/lib/useFeatures";
import LinkList, { type LinkListItem } from "@/components/ui/LinkList";
import { ADMIN_NAV, CATEGORY_NAV, EXTRA_NAV, type NavItem } from "./nav";
import { useMainNav, useRegionNav } from "./useMainNav";

const toItem = (n: NavItem): LinkListItem => ({ href: n.href, label: n.label, icon: n.icon, country: n.flag });

/** The mobile "More" menu: every section, with signed-in pages and the sign-in link depending on the session. */
export default function MoreLinks() {
  const { configured, signedIn, logout } = useAuth();
  const on = useLinkOn();
  const admin = useIsAdmin();
  const mainNav = useMainNav();
  const regionNav = useRegionNav();
  const keep = (items: NavItem[]) => items.filter((i) => on(i.href)).map(toItem);
  const [editing, setEditing] = useState(false);
  const countrySave = useCountrySave();
  const regions = keep(regionNav);
  if (signedIn) regions.push({ key: "edit-countries", label: "Change your countries", icon: SlidersHorizontal, onClick: () => { countrySave.clear(); setEditing(true); } });
  const you: LinkListItem[] = [...keep(admin ? [...EXTRA_NAV, ADMIN_NAV] : EXTRA_NAV), { href: "/about", label: "About & sources", icon: Info }];
  if (configured) {
    you.push(signedIn
      ? { key: "signout", label: "Sign out", icon: LogOut, onClick: () => logout.mutate() }
      : { href: "/signin?next=/more", label: "Sign in", icon: LogIn });
  }
  const groups = ([
    { title: "Browse", items: keep(mainNav.filter((i) => !i.signedIn || signedIn)) },
    { title: "Categories", items: keep(CATEGORY_NAV) },
    { title: "Regions", items: regions },
    { title: "You", items: you },
  ] as { title: string; items: LinkListItem[] }[]).filter((g) => g.items.length);
  return (
    <div className="space-y-7">
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="eyebrow mb-2 px-1">{g.title}</h2>
          {g.title === "Regions" && countrySave.error && <p className="mb-2 px-1 text-xs text-developing" role="alert">{countrySave.error}</p>}
          <LinkList items={g.items} columns={2} />
        </section>
      ))}
      {editing && <CountryEditor onClose={() => setEditing(false)} onSave={countrySave.save} />}
    </div>
  );
}
