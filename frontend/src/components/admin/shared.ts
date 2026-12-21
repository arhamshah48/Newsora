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

type QC = import("@tanstack/react-query").QueryClient;

/**
 * Mutation options that change the cached admin data on screen before the server answers,
 * put it back if the server refuses, and refetch the truth either way.
 */
export function optimistic<V>(qc: QC, edits: { key: readonly unknown[]; apply: (data: never, v: V) => unknown }[]) {
  return {
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey: ["admin"] });
      const before = edits.map((e) => [e.key, qc.getQueryData(e.key)] as const);
      for (const e of edits) qc.setQueryData(e.key, (d: unknown) => (d === undefined ? d : e.apply(d as never, v)));
      return { before };
    },
    onError: (_e: unknown, _v: V, ctx: { before: (readonly [readonly unknown[], unknown])[] } | undefined) => {
      for (const [k, d] of ctx?.before ?? []) qc.setQueryData(k, d);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  };
}

/** Pure updates used by the optimistic mutations. */
export const edit = {
  personOverride: (d: { people: Person[] }, id: string, key: string, enabled: boolean | null) => ({
    ...d, people: d.people.map((p) => {
      if (p.id !== id) return p;
      const overrides = { ...p.overrides };
      if (enabled === null) delete overrides[key]; else overrides[key] = enabled;
      return { ...p, overrides };
    }),
  }),
  personGroup: (d: { people: Person[] }, id: string, group: number | null) =>
    ({ ...d, people: d.people.map((p) => (p.id === id ? { ...p, groupId: group } : p)) }),
  siteSwitch: (d: Overview, key: string, enabled: boolean) =>
    ({ ...d, site: { ...d.site, [key]: { ...(d.site[key] ?? { updatedAt: new Date().toISOString(), updatedBy: null }), enabled } } }),
  groupSwitch: (d: Overview, id: number, key: string, enabled: boolean | null) => ({
    ...d, groups: d.groups.map((g) => {
      if (g.id !== id) return g;
      const features = { ...g.features };
      if (enabled === null) delete features[key]; else features[key] = enabled;
      return { ...g, features };
    }),
  }),
};
