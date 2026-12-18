"use client";

import { useSite } from "@/lib/site";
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
