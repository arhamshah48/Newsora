"use client";

import { useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createStore } from "./storage";
import type { Office } from "./alerts";

/**
 * Saved locations (called "offices" in code and storage) are a signed-in feature: the administrator's
 * locations live on the server and follow them to any browser. Visitors who are not signed in have no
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

export interface AuthState { configured: boolean; admin: boolean }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init, credentials: "same-origin",
    headers: { Accept: "application/json", ...(init?.body ? { "Content-Type": "application/json" } : {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error((body && typeof body.error === "string" && body.error) || `Request failed (${res.status})`);
  return body as T;
}

/** Whether admin sign-in exists on this site, and whether this browser is signed in. */
export function useAuth() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["auth"], queryFn: () => call<AuthState>("/auth"), staleTime: 5 * 60_000, retry: 1 });
  const after = (s: AuthState) => { qc.setQueryData(["auth"], s); qc.removeQueries({ queryKey: ["offices"] }); };
  const login = useMutation({ mutationFn: (password: string) => call<AuthState>("/auth", { method: "POST", body: JSON.stringify({ password }) }), onSuccess: after });
  const logout = useMutation({ mutationFn: () => call<AuthState>("/auth", { method: "DELETE" }), onSuccess: after });
  return { configured: q.data?.configured ?? false, admin: q.data?.admin ?? false, loading: q.isLoading, login, logout };
}

const officeBody = (o: Partial<Office>) => JSON.stringify({
  ...(o.name !== undefined && { name: o.name }), ...(o.address !== undefined && { address: o.address }),
  ...(o.city !== undefined && { city: o.city }), ...(o.lat !== undefined && { lat: o.lat }),
  ...(o.lon !== undefined && { lon: o.lon }), ...(o.radiusKm !== undefined && { radiusKm: o.radiusKm }),
});

/**
 * The office list in use: the admin's saved offices when signed in, otherwise this browser's.
 * add() resolves to the stored office (with its server id when saved to the account).
 */
export function useOffices() {
  const qc = useQueryClient();
  const { admin } = useAuth();
  const local = useSyncExternalStore(officeStore.subscribe, officeStore.read, officeStore.serverSnapshot);
  const server = useQuery({ queryKey: ["offices"], queryFn: () => call<Office[]>("/offices"), enabled: admin, staleTime: 60_000 });
  const refresh = () => qc.invalidateQueries({ queryKey: ["offices"] });

  if (admin) {
    return {
      offices: server.data ?? [],
      source: "account" as const,
      loading: server.isLoading,
      localCount: local.length,
      add: async (o: Office) => { const saved = await call<Office>("/offices", { method: "POST", body: officeBody(o) }); await refresh(); return saved; },
      update: async (id: string, patch: Partial<Office>) => {
        qc.setQueryData<Office[]>(["offices"], (cur) => cur?.map((o) => (o.id === id ? { ...o, ...patch } : o)));
        try { await call<Office>(`/offices/${encodeURIComponent(id)}`, { method: "PATCH", body: officeBody(patch) }); } finally { await refresh(); }
      },
      remove: async (id: string) => { await call(`/offices/${encodeURIComponent(id)}`, { method: "DELETE" }); await refresh(); },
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
