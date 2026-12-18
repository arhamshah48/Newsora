"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_THEME, normalizeTheme, type ThemeId } from "./themes";

/**
 * Local-only persistence (no accounts). Saved stories and preferences live in this browser's
 * localStorage and do not sync across devices.
 */

export interface SavedItem {
  key: string; // "story:12" | "article:34"
  kind: "story" | "article";
  id: number;
  title: string;
  url: string | null;
  publisher: string | null;
  imageUrl: string | null;
  summary: string | null;
  publishedAt: string | null;
  savedAt: string;
}

export interface Preferences {
  theme: ThemeId;
  /** Whether the reader picked a theme themselves (else the site's default applies). */
  themeChosen: boolean;
  categories: string[];
  countries: string[];
  /** News scope: the account's preferred countries, or the whole world. */
  scope: "mine" | "world";
  publishers: string[];
  density: "comfortable" | "compact";
  autoUpdate: boolean;
  notifications: boolean;
  sidebarCollapsed: boolean;
  tickerPaused: boolean;
}

export const DEFAULT_PREFS: Preferences = {
  theme: DEFAULT_THEME,
  themeChosen: false,
  categories: [],
  countries: [],
  scope: "mine",
  publishers: [],
  density: "comfortable",
  autoUpdate: true,
  notifications: false,
  sidebarCollapsed: false,
  tickerPaused: false,
};

export function createStore<T>(key: string, fallback: T, validate: (v: unknown) => T) {
  let cache: T = fallback;
  let loaded = false;
  const listeners = new Set<() => void>();

  const read = (): T => {
    if (typeof window === "undefined") return fallback;
    if (!loaded) {
      loaded = true;
      try {
        const raw = window.localStorage.getItem(key);
        cache = raw ? validate(JSON.parse(raw)) : fallback;
      } catch {
        cache = fallback;
      }
    }
    return cache;
  };

  const write = (next: T) => {
    cache = next;
    try { window.localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage full / disabled */ }
    listeners.forEach((l) => l());
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", (e) => {
      if (e.key === key) { loaded = false; read(); listeners.forEach((l) => l()); }
    });
  }

  const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
  return { read, write, subscribe, serverSnapshot: () => fallback };
}

const savedStore = createStore<SavedItem[]>("wnp.saved.v1", [], (v) =>
  Array.isArray(v) ? (v as SavedItem[]).filter((x) => x && typeof x.key === "string" && typeof x.title === "string").slice(0, 1000) : []);

const prefsStore = createStore<Preferences>("wnp.prefs.v1", DEFAULT_PREFS, (v) => {
  const o = (v && typeof v === "object" ? v : {}) as Partial<Preferences>;
  return {
    ...DEFAULT_PREFS,
    ...o,
    theme: normalizeTheme(o.theme),
    // Older saves had no flag: a non-default theme there was the reader's choice.
    themeChosen: typeof o.themeChosen === "boolean" ? o.themeChosen : normalizeTheme(o.theme) !== DEFAULT_THEME,
    density: o.density === "compact" ? "compact" : "comfortable",
    scope: o.scope === "world" ? "world" : "mine",
    categories: Array.isArray(o.categories) ? o.categories.filter((s) => typeof s === "string") : [],
    countries: Array.isArray(o.countries) ? o.countries.filter((s) => typeof s === "string") : [],
    publishers: Array.isArray(o.publishers) ? o.publishers.filter((s) => typeof s === "string") : [],
  };
});

export function useSaved() {
  const items = useSyncExternalStore(savedStore.subscribe, savedStore.read, savedStore.serverSnapshot);
  return {
    items,
    isSaved: (key: string) => items.some((i) => i.key === key),
    toggle: (item: Omit<SavedItem, "savedAt">) => {
      const cur = savedStore.read();
      savedStore.write(cur.some((i) => i.key === item.key)
        ? cur.filter((i) => i.key !== item.key)
        : [{ ...item, savedAt: new Date().toISOString() }, ...cur]);
    },
    remove: (key: string) => savedStore.write(savedStore.read().filter((i) => i.key !== key)),
    clear: () => savedStore.write([]),
  };
}

export function usePrefs() {
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.read, prefsStore.serverSnapshot);
  return {
    prefs,
    update: (patch: Partial<Preferences>) => prefsStore.write({ ...prefsStore.read(), ...patch }),
    reset: () => prefsStore.write(DEFAULT_PREFS),
  };
}

export const readPrefs = () => prefsStore.read();
