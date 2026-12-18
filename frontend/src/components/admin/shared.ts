import type { SiteConfig } from "@/lib/siteConfig";

export interface Counts { people: number; active24h: number; signups7d: number; events24h: number; failed24h: number }
export interface SiteSetting { enabled: boolean; updatedAt: string; updatedBy: string | null }
export interface Group { id: number; name: string; color: string; members: number; features: Record<string, boolean> }
export interface Overview { counts: Counts; site: Record<string, SiteSetting>; groups: Group[]; config: SiteConfig }
export interface Person {
  id: string; email: string | null; createdAt: string; lastSignInAt: string | null; confirmed: boolean; provider: string;
  admin: boolean; countries: string[]; overrides: Record<string, boolean>; lastSeenAt: string | null; events7d: number;
  groupId: number | null;
}

export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`/api/admin/${path}`, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((body as { error?: string }).error ?? "Something went wrong");
  return body as T;
}

/** The site-wide switches as plain on/off values. */
export const siteValues = (site: Record<string, SiteSetting>) =>
  Object.fromEntries(Object.entries(site).map(([k, v]) => [k, v.enabled]));

export const GROUP_COLORS = ["#2563EB", "#7C3AED", "#DB2777", "#E65127", "#D97706", "#16A34A", "#0891B2", "#475569"];
