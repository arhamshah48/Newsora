import { z } from "zod";
import { THEMES, type ThemeId } from "./themes.ts";

/*
 * What an admin can set for the whole site: its look (default theme, whether readers may change it, the
 * highlight colour, the names and order of the main menu) and an announcement banner. Validated with the same
 * schema when saved and when read, so a bad row can't break the site.
 */

const Hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
// A same-site path, or an https link.
const Link = z.string().trim().max(300).refine((v) => (v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\")) || /^https:\/\/[^\s"'<>]+$/.test(v), "Use a path like /news or an https:// link");

export const MenuItem = z.object({ href: z.string().regex(/^\/[a-z0-9/_-]*$/), label: z.string().trim().min(1).max(30) });

export const Look = z.object({
  theme: z.enum(THEMES.map((t) => t.id) as [ThemeId, ...ThemeId[]]),
  lockTheme: z.boolean(),
  highlight: Hex.nullable(),
  menu: z.array(MenuItem).max(12).nullable(),
});

export const Banner = z.object({
  active: z.boolean(),
  text: z.string().trim().max(280),
  tone: z.enum(["info", "success", "warning", "alert"]),
  linkHref: Link.or(z.literal("")).default(""),
  linkLabel: z.string().trim().max(40).default(""),
  endsAt: z.string().datetime({ offset: true }).nullable(),
  audience: z.enum(["everyone", "signed_in"]),
  /** Changes whenever the text changes, so a reader who closed an old banner still sees a new one. */
  version: z.string().max(40).default(""),
});

export type LookConfig = z.infer<typeof Look>;
export type BannerConfig = z.infer<typeof Banner>;
export interface SiteConfig { look: LookConfig; banner: BannerConfig }

export const DEFAULT_SITE: SiteConfig = {
  look: { theme: "editorial", lockTheme: false, highlight: null, menu: null },
  banner: { active: false, text: "", tone: "info", linkHref: "", linkLabel: "", endsAt: null, audience: "everyone", version: "" },
};

export function parseSite(raw: Record<string, unknown>): SiteConfig {
  const look = Look.safeParse(raw.look);
  const banner = Banner.safeParse(raw.banner);
  return { look: look.success ? look.data : DEFAULT_SITE.look, banner: banner.success ? banner.data : DEFAULT_SITE.banner };
}

/** Whether the banner should show now (active, has text, not past its end). */
export const bannerLive = (b: BannerConfig, now = Date.now()) =>
  b.active && b.text.length > 0 && (!b.endsAt || new Date(b.endsAt).getTime() > now);

/** "#E65127" → "230 81 39", the form the CSS colour variables use. */
export const hexToTriplet = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");

export const BANNER_TONES: Record<BannerConfig["tone"], { label: string; bg: string; fg: string }> = {
  info: { label: "Information", bg: "#1D4ED8", fg: "#FFFFFF" },
  success: { label: "Good news", bg: "#15803D", fg: "#FFFFFF" },
  warning: { label: "Heads up", bg: "#B45309", fg: "#FFFFFF" },
  alert: { label: "Urgent", bg: "#B91C1C", fg: "#FFFFFF" },
};
