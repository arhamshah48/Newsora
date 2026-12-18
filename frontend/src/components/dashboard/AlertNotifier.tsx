"use client";

import { useEffect, useRef } from "react";
import { useAlertSettings, seenAlerts } from "@/lib/officeStore";
import { useAlerts } from "./useIncidents";
import { SEVERITY_LABEL } from "@/lib/alerts";
import { pushActive } from "@/lib/push";

/**
 * Raises browser notifications for new alerts near the user's offices while the site is open in any tab
 * (including background tabs), and shows the alert count in the tab title.
 * On first load existing alerts are only recorded, so opening the site does not flood notifications.
 */
export default function AlertNotifier() {
  const { settings } = useAlertSettings();
  const alerts = useAlerts(1);
  const primed = useRef(false);

  // Next.js rewrites <title> on navigation, so re-apply the count whenever the title changes.
  const listed = alerts.filter((a) => a.incident.severity >= settings.minSeverity).length;
  useEffect(() => {
    const apply = () => {
      const base = document.title.replace(/^\(\d+\) /, "");
      const want = listed > 0 ? `(${listed}) ${base}` : base;
      if (document.title !== want) document.title = want;
    };
    apply();
    const obs = new MutationObserver(apply);
    obs.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => obs.disconnect();
  }, [listed]);

  useEffect(() => {
    const seen = seenAlerts.read();
    const candidates = alerts.filter((a) => a.incident.severity >= settings.notifyMinSeverity);
    const fresh = candidates.filter((a) => !(a.key in seen));
    if (!primed.current) {
      primed.current = true;
      if (Object.keys(seen).length === 0) { seenAlerts.mark(candidates.map((a) => a.key)); return; }
    }
    if (!fresh.length) return;
    seenAlerts.mark(fresh.map((a) => a.key));
    if (!settings.notify || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    if (pushActive()) return; // the server already sends these to this browser as push notifications
    const show = (title: string, body: string, tag: string) => {
      try {
        const n = new Notification(title, { body, tag, icon: "/icon-192.png" });
        n.onclick = () => { window.focus(); n.close(); };
      } catch { /* some mobile browsers only allow notifications from a service worker */ }
    };
    if (fresh.length > 3) {
      show(`${fresh.length} new alerts near your locations`, fresh.slice(0, 3).map((a) => `${a.incident.title} · ${a.office.name}`).join("\n"), "wnp-batch");
    } else {
      for (const a of fresh) {
        const where = a.inside ? `${a.office.name} is inside the alert area` : `${a.distanceKm < 1 ? `${Math.round(a.distanceKm * 1000)} m` : `${a.distanceKm.toFixed(1)} km`} from ${a.office.name}`;
        show(`${SEVERITY_LABEL[a.incident.severity]}: ${a.incident.title}`, `${where}\n${a.incident.area ?? ""} · ${a.incident.publisher}`.trim(), a.key);
      }
    }
  }, [alerts, settings.notify, settings.notifyMinSeverity]);

  return null;
}
