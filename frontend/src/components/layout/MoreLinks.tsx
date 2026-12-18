"use client";

import { Info, LogIn, LogOut } from "lucide-react";
import { useAuth } from "@/lib/officeStore";
import LinkList, { type LinkListItem } from "@/components/ui/LinkList";
import { CATEGORY_NAV, EXTRA_NAV, MAIN_NAV, REGION_NAV, type NavItem } from "./nav";

const toItem = (n: NavItem): LinkListItem => ({ href: n.href, label: n.label, icon: n.icon, country: n.flag });

/** The mobile "More" menu: every section, with signed-in pages and the sign-in link depending on the session. */
export default function MoreLinks() {
  const { configured, signedIn, logout } = useAuth();
  const you: LinkListItem[] = [...EXTRA_NAV.map(toItem), { href: "/about", label: "About & sources", icon: Info }];
  if (configured) {
    you.push(signedIn
      ? { key: "signout", label: "Sign out", icon: LogOut, onClick: () => logout.mutate() }
      : { href: "/signin?next=/more", label: "Sign in", icon: LogIn });
  }
  const groups: { title: string; items: LinkListItem[] }[] = [
    { title: "Browse", items: MAIN_NAV.filter((i) => !i.signedIn || signedIn).map(toItem) },
    { title: "Categories", items: CATEGORY_NAV.map(toItem) },
    { title: "Regions", items: REGION_NAV.map(toItem) },
    { title: "You", items: you },
  ];
  return (
    <div className="space-y-7">
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="eyebrow mb-2 px-1">{g.title}</h2>
          <LinkList items={g.items} columns={2} />
        </section>
      ))}
    </div>
  );
}
