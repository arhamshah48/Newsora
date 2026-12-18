"use client";

import { Globe2, MapPin } from "lucide-react";
import { useSite } from "@/lib/site";
import { useProfile } from "@/lib/profile";
import { countryLabel } from "@/lib/format";
import { MAIN_NAV, type NavItem } from "./nav";

/**
 * The main menu in the admin's order and with their names. Items the admin's list doesn't mention keep their
 * place after it, so a new page never disappears; hiding a page is done with its feature switch.
 */
export function arrangeMenu(menu: { href: string; label: string }[] | null): NavItem[] {
  if (!menu?.length) return MAIN_NAV;
  const byHref = new Map(MAIN_NAV.map((i) => [i.href, i]));
  const listed = menu.flatMap((m) => {
    const base = byHref.get(m.href);
    return base ? [{ ...base, label: m.label || base.label }] : [];
  });
  const seen = new Set(listed.map((i) => i.href));
  return [...listed, ...MAIN_NAV.filter((i) => !seen.has(i.href))];
}

export const useMainNav = () => arrangeMenu(useSite().look.menu);

/**
 * The Regions menu: the reader's own countries, then one link to every other country. Before the profile has
 * loaded (or for an account without countries yet) it is just the link to all countries.
 */
export function useRegionNav(): NavItem[] {
  const chosen = useProfile().data?.countries ?? [];
  return [
    ...chosen.map((iso) => ({ href: `/country/${iso.toLowerCase()}`, label: countryLabel(iso), icon: MapPin, flag: iso.toUpperCase() })),
    { href: "/countries", label: chosen.length ? "Other countries" : "All countries", icon: Globe2 },
  ];
}
