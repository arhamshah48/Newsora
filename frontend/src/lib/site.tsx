"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_SITE, type SiteConfig } from "./siteConfig";
import { usePrefs } from "./storage";
import type { ThemeId } from "./themes";

/** The admin's site settings (look and banner), read on the server for each page and passed down. */
const SiteContext = createContext<SiteConfig>(DEFAULT_SITE);
export const SiteProvider = ({ value, children }: { value: SiteConfig; children: ReactNode }) =>
  <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
export const useSite = () => useContext(SiteContext);

/** The theme in use: the reader's choice, unless the admin locked it; otherwise the site's default. */
export function useTheme() {
  const { look } = useSite();
  const { prefs, update } = usePrefs();
  const locked = look.lockTheme;
  const theme: ThemeId = !locked && prefs.themeChosen ? prefs.theme : look.theme;
  return { theme, locked, setTheme: (t: ThemeId) => { if (!locked) update({ theme: t, themeChosen: true }); } };
}
