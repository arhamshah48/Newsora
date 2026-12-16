"use client";

import { useSyncExternalStore } from "react";
import { createStore } from "./storage";
import type { Office } from "./alerts";

/**
 * Offices and alert settings are kept only in this browser (no accounts), like saved stories.
 * Nothing about them is sent to the server: matching happens on this device.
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
          lat: o.lat, lon: o.lon, radiusKm: o.radiusKm }))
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

export function useOffices() {
  const offices = useSyncExternalStore(officeStore.subscribe, officeStore.read, officeStore.serverSnapshot);
  return {
    offices,
    add: (o: Office) => officeStore.write([...officeStore.read(), o].slice(0, 50)),
    update: (id: string, patch: Partial<Office>) => officeStore.write(officeStore.read().map((o) => (o.id === id ? { ...o, ...patch } : o))),
    remove: (id: string) => officeStore.write(officeStore.read().filter((o) => o.id !== id)),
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
