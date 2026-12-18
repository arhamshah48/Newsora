/** The four Newsora themes. The id is stored in preferences and set as data-theme on <html>. */
export const THEMES = [
  { id: "editorial", label: "Editorial", hint: "Charcoal & coral on white", dark: false, swatch: ["#FFFFFF", "#1E242B", "#E65127"] },
  { id: "dark", label: "Midnight", hint: "Midnight dispatch, dark", dark: true, swatch: ["#11151C", "#F3F4F6", "#E65127"] },
  { id: "warm-editorial", label: "Broadsheet", hint: "Warm paper tones", dark: false, swatch: ["#FAF8F5", "#1E242B", "#E65127"] },
  { id: "signal-slate", label: "Slate", hint: "Cool slate with blue links", dark: false, swatch: ["#F8FAFC", "#2563EB", "#E65127"] },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const DEFAULT_THEME: ThemeId = "editorial";
/** Background colour of each theme, for the browser's theme-color. */
export const THEME_BG: Record<ThemeId, string> = { editorial: "#FFFFFF", dark: "#11151C", "warm-editorial": "#FAF8F5", "signal-slate": "#F8FAFC" };

/** Accepts stored values from older versions ("light" becomes Editorial). */
export function normalizeTheme(v: unknown): ThemeId {
  if (v === "light") return "editorial";
  return THEMES.some((t) => t.id === v) ? (v as ThemeId) : DEFAULT_THEME;
}
export const isDarkTheme = (t: ThemeId) => t === "dark";

/** Sets the theme on <html>: data-theme picks the palette, .light/.dark pick map styles and category colours. */
export function applyTheme(t: ThemeId) {
  const el = document.documentElement;
  el.dataset.theme = t;
  el.classList.toggle("light", !isDarkTheme(t));
  el.classList.toggle("dark", isDarkTheme(t));
  document.querySelector('meta[name="theme-color"]:not([media])')?.setAttribute("content", THEME_BG[t]);
}

/**
 * Runs before first paint (inlined in <head>) so the page never flashes the wrong theme. Mirrors useTheme: the
 * reader's own choice unless the admin locked the theme, else the site's default.
 */
export function themeScript(siteTheme: ThemeId, lock: boolean) {
  const ids = JSON.stringify(THEMES.map((t) => t.id));
  return `try{var p=JSON.parse(localStorage.getItem('wnp.prefs.v1')||'{}')||{},t=p.theme,s=${JSON.stringify(siteTheme)};if(t==='light')t='editorial';var c=p.themeChosen;if(c===undefined)c=!!t&&t!=='editorial';if(${lock}||!c||${ids}.indexOf(t)<0)t=s;var d=document.documentElement;d.dataset.theme=t;d.classList.add(t==='dark'?'dark':'light')}catch(e){document.documentElement.classList.add('light')}`;
}
