"use client";

/**
 * Web Push for location alerts: registers /sw.js, subscribes this browser with the server's public key and saves the
 * subscription for the signed-in account. Alerts then arrive even when no Newsora tab is open.
 */

const KEY = "wnp.pushEndpoint";

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;

/** True when this browser has a push subscription saved on the server (the in-page notifier then stays quiet). */
export const pushActive = () => {
  try { return typeof window !== "undefined" && !!localStorage.getItem(KEY); } catch { return false; }
};

function keyBytes(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Subscribe (or refresh the minimum severity). Returns null on success, otherwise a message for the reader. */
export async function enablePush(minSeverity: number): Promise<string | null> {
  if (!pushSupported()) return "This browser can't receive alerts while Newsora is closed. On iPhone, add Newsora to your Home Screen first.";
  const info = await fetch("/api/push").then((r) => (r.ok ? r.json() : null)).catch(() => null) as { enabled: boolean; publicKey: string | null } | null;
  if (!info?.enabled || !info.publicKey) return "Background alerts aren't available on this server yet.";
  try {
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    const want = keyBytes(info.publicKey);
    const current = sub?.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
    if (sub && current && (current.length !== want.length || current.some((b, k) => b !== want[k]))) { await sub.unsubscribe(); sub = null; }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want as BufferSource });
    const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...sub.toJSON(), minSeverity }) });
    if (!r.ok) return r.status === 401 ? "Sign in again to turn on background alerts." : "Couldn't save background alerts. Try again.";
    localStorage.setItem(KEY, sub.endpoint);
    return null;
  } catch {
    return "Couldn't turn on background alerts in this browser.";
  }
}

export async function disablePush(): Promise<void> {
  try {
    localStorage.removeItem(KEY);
    const reg = await navigator.serviceWorker?.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe();
  } catch { /* nothing to undo */ }
}
