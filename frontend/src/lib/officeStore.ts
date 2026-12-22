"use client";

import { useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createStore } from "./storage";
import type { Office } from "./alerts";

/**
 * Saved locations (called "offices" in code and storage) are a signed-in feature: each account's
 * locations live on the server and follow the person to any browser. Visitors who are not signed in have no
 * locations, so the alerts, location view and daily briefing are hidden from them. Locations an older
 * version stored in this browser stay there untouched, and can be moved to the account after sign-in.
 * Alert settings always stay in the browser.
 */

export interface AlertSettings {
  minSeverity: 1 | 2 | 3 | 4;        // which alerts to list
  notify: boolean;                   // browser notifications on/off
  notifyMinSeverity: 1 | 2 | 3 | 4;  // which alerts trigger a notification
}
export const DEFAULT_ALERT_SETTINGS: AlertSettings = { minSeverity: 2, notify: false, notifyMinSeverity: 3 };

const sev = (v: unknown, d: 1 | 2 | 3 | 4) => (v === 1 || v === 2 || v === 3 || v === 4 ? v : d);
const finite = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;

const officeStore = createStore<Office[]>("wnp.offices.v1", [], (v) =>
  Array.isArray(v)
    ? (v as Office[]).filter((o) => o && typeof o.id === "string" && typeof o.name === "string"
        && finite(o.lat, -90, 90) && finite(o.lon, -180, 180) && finite(o.radiusKm, 0.1, 500))
        .map((o) => ({ id: o.id, name: o.name.slice(0, 80), address: typeof o.address === "string" ? o.address.slice(0, 200) : null,
          city: typeof o.city === "string" ? o.city.slice(0, 80) : null, lat: o.lat, lon: o.lon, radiusKm: o.radiusKm }))
        .slice(0, 50)
    : []);

const settingsStore = createStore<AlertSettings>("wnp.alertSettings.v1", DEFAULT_ALERT_SETTINGS, (v) => {
  const o = (v && typeof v === "object" ? v : {}) as Partial<AlertSettings>;
  return { minSeverity: sev(o.minSeverity, 2), notify: o.notify === true, notifyMinSeverity: sev(o.notifyMinSeverity, 3) };
});

/** Alert keys this browser has already notified about, with when (pruned after a week). */
const seenStore = createStore<Record<string, number>>("wnp.alertsSeen.v1", {}, (v) => {
  const out: Record<string, number> = {};
  if (v && typeof v === "object") for (const [k, t] of Object.entries(v)) if (typeof t === "number") out[k] = t;
  return out;
});

export const newOfficeId = () => `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export interface AuthState {
  configured: boolean; google: boolean;
  user: { email: string | null; admin?: boolean; features?: Record<string, boolean> | null } | null;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init, credentials: "same-origin",
    headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error((body && typeof body.error === "string" && body.error) || `Request failed (${res.status})`);
  return body as T;
}

const post = <T,>(path: string, body: unknown) => call<T>(path, { method: "POST", body: JSON.stringify(body) });

/** Whether accounts exist on this site, which sign-in methods are on, and who is signed in. */
export function useAuth() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["auth"], queryFn: () => call<AuthState>("/auth"), staleTime: 5 * 60_000, retry: 1 });
  /** After signing in or out: fetch the session again and drop anything that belonged to the previous one. */
  const changed = async () => {
    qc.removeQueries({ queryKey: ["offices"] });
    await qc.invalidateQueries({ queryKey: ["auth"] });
  };
  const signIn = useMutation({ mutationFn: (c: { email: string; password: string }) => post<unknown>("/auth/signin", c), onSuccess: changed });
  const signUp = useMutation({
    mutationFn: (c: { email: string; password: string; countries?: string[] }) => post<{ signedIn: boolean; checkEmail?: boolean }>("/auth/signup", c),
    onSuccess: (r) => { if (r.signedIn) void changed(); },
  });
  const google = useMutation({
    mutationFn: (next: string) => post<{ url: string }>("/auth/google", { next }),
    onSuccess: (r) => { window.location.assign(r.url); },
  });
  const reset = useMutation({ mutationFn: (email: string) => post<{ ok: boolean }>("/auth/reset", { email }) });
  const logout = useMutation({
    mutationFn: () => call<AuthState>("/auth", { method: "DELETE" }),
    // A full page load, so nothing from the account stays on screen and the sign-in gate applies again.
    onSuccess: (s) => { qc.clear(); qc.setQueryData(["auth"], s); window.location.assign("/signin"); },
  });
  const user = q.data?.user ?? null;
  return {
    configured: q.data?.configured ?? false, googleOn: q.data?.google ?? false, user, signedIn: !!user, loading: q.isLoading,
    signIn, signUp, google, reset, logout, refresh: changed,
  };
}

const officeBody = (o: Partial<Office>) => JSON.stringify({
  ...(o.name !== undefined && { name: o.name }), ...(o.address !== undefined && { address: o.address }),
  ...(o.city !== undefined && { city: o.city }), ...(o.lat !== undefined && { lat: o.lat }),
  ...(o.lon !== undefined && { lon: o.lon }), ...(o.radiusKm !== undefined && { radiusKm: o.radiusKm }),
});

/**
 * The location list in use: the signed-in account's saved locations; nobody else has any.
 * add() resolves to the stored office (with its server id when saved to the account).
 */
export function useOffices() {
  const qc = useQueryClient();
  const { signedIn, user } = useAuth();
  const allowed = signedIn && user?.features?.locations !== false; // an admin can switch saved locations off
  const local = useSyncExternalStore(officeStore.subscribe, officeStore.read, officeStore.serverSnapshot);
  const server = useQuery({ queryKey: ["offices"], queryFn: () => call<Office[]>("/offices"), enabled: allowed, staleTime: 60_000 });
  const refresh = () => qc.invalidateQueries({ queryKey: ["offices"] });
  /** Apply a change to the cached list now (cancelling any fetch that would overwrite it); returns the old list for rollback. */
  const optimistic = async (change: (cur: Office[]) => Office[]) => {
    await qc.cancelQueries({ queryKey: ["offices"] });
    const before = qc.getQueryData<Office[]>(["offices"]);
    qc.setQueryData<Office[]>(["offices"], (cur) => change(cur ?? []));
    return before;
  };

  if (signedIn) {
    return {
      offices: server.data ?? [],
      source: "account" as const,
      loading: server.isLoading,
      localCount: local.length,
      // Optimistic: the list changes on screen at once; if the server refuses, it goes back and the error is raised.
      add: async (o: Office) => {
        const tempId = `pending-${Date.now()}`;
        const before = await optimistic((cur) => [...cur, { ...o, id: tempId }]);
        try {
          const saved = await call<Office>("/offices", { method: "POST", body: officeBody(o) });
          qc.setQueryData<Office[]>(["offices"], (cur) => cur?.map((x) => (x.id === tempId ? saved : x)));
          return saved;
        } catch (e) { qc.setQueryData(["offices"], before); throw e; } finally { void refresh(); }
      },
      update: async (id: string, patch: Partial<Office>) => {
        const before = await optimistic((cur) => cur.map((o) => (o.id === id ? { ...o, ...patch } : o)));
        try { await call<Office>(`/offices/${encodeURIComponent(id)}`, { method: "PATCH", body: officeBody(patch) }); }
        catch (e) { qc.setQueryData(["offices"], before); throw e; } finally { void refresh(); }
      },
      remove: async (id: string) => {
        const before = await optimistic((cur) => cur.filter((o) => o.id !== id));
        try { await call(`/offices/${encodeURIComponent(id)}`, { method: "DELETE" }); }
        catch (e) { qc.setQueryData(["offices"], before); throw e; } finally { void refresh(); }
      },
      /** Copies this browser's offices into the account, then clears them from the browser. */
      importLocal: async () => {
        if (!local.length) return;
        await call<Office[]>("/offices/import", { method: "POST", body: JSON.stringify(local.map((o) => JSON.parse(officeBody(o)))) });
        officeStore.write([]);
        await refresh();
      },
    };
  }
  // Not signed in: no locations. Nothing is read from or written to this browser's old list.
  return {
    offices: [] as Office[],
    source: "none" as const,
    loading: false,
    localCount: 0,
    add: async (o: Office): Promise<Office> => { void o; throw new Error("Sign in to save locations"); },
    update: async (id: string, patch: Partial<Office>) => { void id; void patch; },
    remove: async (id: string) => { void id; },
    importLocal: async () => {},
  };
}

export function useAlertSettings() {
  const settings = useSyncExternalStore(settingsStore.subscribe, settingsStore.read, settingsStore.serverSnapshot);
  return { settings, update: (p: Partial<AlertSettings>) => settingsStore.write({ ...settingsStore.read(), ...p }) };
}

export const seenAlerts = {
  read: () => seenStore.read(),
  mark: (keys: string[]) => {
    const now = Date.now();
    const cur = seenStore.read();
    const next: Record<string, number> = {};
    for (const [k, t] of Object.entries(cur)) if (now - t < 7 * 24 * 3600_000) next[k] = t;
    for (const k of keys) next[k] = next[k] ?? now;
    seenStore.write(next);
  },
};
