import { createECDH, hkdfSync } from "node:crypto";
import webpush from "web-push";
import { z } from "zod";
import { config } from "./config";
import type { Sql } from "./db";
import { incidents } from "./incidentQueries";
import { officesByUser } from "./offices";
import { entitlementsMany, type Entitlements } from "./entitlements";
import { layerKey } from "@/lib/features";
import { matchAlerts, SEVERITY_LABEL, type Alert } from "@/lib/alerts";

/*
 * Browser push alerts for saved locations. When an ingest run stores incidents that are new since the previous
 * run, every subscribed browser gets a notification for the ones near a saved location, even with the site closed.
 *
 * Keys: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY when set; otherwise a key pair derived one-way from CRON_SECRET
 * (HKDF with a push-only label), so no extra secret has to be managed. Changing CRON_SECRET changes the keys, and
 * browsers then need to turn alerts on again.
 */

const b64url = (b: Buffer) => b.toString("base64url");
let keys: { publicKey: string; privateKey: string } | null | undefined;

export function vapidKeys(): { publicKey: string; privateKey: string } | null {
  if (keys !== undefined) return keys;
  const pub = process.env.VAPID_PUBLIC_KEY?.trim(), priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (pub && priv) return (keys = { publicKey: pub, privateKey: priv });
  const secret = config.cronSecret;
  if (!secret || secret.length < 16) return (keys = null);
  for (let n = 0; n < 8; n++) {
    const d = Buffer.from(hkdfSync("sha256", secret, "newsora", `web-push-vapid-v1:${n}`, 32));
    try {
      const ecdh = createECDH("prime256v1");
      ecdh.setPrivateKey(d);
      return (keys = { publicKey: b64url(ecdh.getPublicKey()), privateKey: b64url(d) });
    } catch { /* out of range for the curve (vanishingly rare): try the next label */ }
  }
  return (keys = null);
}

export const PushSubscriptionInput = z.object({
  endpoint: z.string().url().max(1000).refine((u) => u.startsWith("https://"), "Push endpoint must use https"),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
  minSeverity: z.number().int().min(1).max(4).default(3),
});

/** Saves this browser's subscription for the account. A browser that signs in to another account moves to it. */
export async function saveSubscription(db: Sql, userId: string, s: z.infer<typeof PushSubscriptionInput>) {
  await db`
    insert into push_subscription (user_id, endpoint, p256dh, auth, min_severity)
    values (${userId}, ${s.endpoint}, ${s.keys.p256dh}, ${s.keys.auth}, ${s.minSeverity})
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
      min_severity = excluded.min_severity, failures = 0`;
}

export async function removeSubscription(db: Sql, userId: string, endpoint: string) {
  await db`delete from push_subscription where endpoint = ${endpoint} and user_id = ${userId}`;
}

const fmtKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);

interface Payload { title: string; body: string; tag: string; url: string }

function payloadFor(alerts: Alert[]): Payload {
  if (alerts.length === 1) {
    const a = alerts[0], i = a.incident;
    const where = a.inside ? `${a.office.name} is inside the alert area` : `${fmtKm(a.distanceKm)} from ${a.office.name}`;
    return { title: `${SEVERITY_LABEL[i.severity]}: ${i.title}`.slice(0, 120),
      body: `${where}${i.area ? `. ${i.area}` : ""}. ${i.publisher}`.slice(0, 240), tag: a.key, url: "/" };
  }
  return { title: `${alerts.length} new alerts near your locations`,
    body: alerts.slice(0, 3).map((a) => `${a.incident.title} (${a.office.name})`).join("\n").slice(0, 240), tag: "wnp-batch", url: "/" };
}

/** Sends notifications for incidents first seen since the previous call. Returns how many notifications went out. */
export async function sendLocationAlerts(db: Sql): Promise<number> {
  const k = vapidKeys();
  // Move the marker first so overlapping runs never send the same incident twice.
  const claimed = await db<{ prev: Date }[]>`
    with prev as (select last_run_at from job_state where name = 'push_alerts' for update)
    update job_state set last_run_at = now() from prev where name = 'push_alerts' returning prev.last_run_at as prev`;
  if (!k || !claimed.length) return 0;
  const subs = await db<{ id: number; user_id: string; endpoint: string; p256dh: string; auth: string; min_severity: number }[]>`
    select id, user_id, endpoint, p256dh, auth, min_severity from push_subscription where failures < 6 and user_id is not null`;
  if (!subs.length) return 0;
  // Never reach back more than six hours, even if alerts were off for a while.
  const since = Math.max(claimed[0].prev.getTime(), Date.now() - 6 * 3600_000);
  const [feed, byUser] = await Promise.all([incidents(0), officesByUser()]);
  if (!byUser.size) return 0;
  const fresh = feed.incidents.filter((i) => i.active && Date.parse(i.firstSeen) > since);
  if (!fresh.length) return 0;
  // Each account is alerted only about its own locations. Same rule as the in-app list: police calls only when
  // moderate or worse.
  const alertsFor = new Map<string, Alert[]>();
  for (const [user, offices] of byUser) {
    const a = matchAlerts(offices, fresh, 1).filter((x) => x.incident.kind !== "POLICE" || x.incident.severity >= 3);
    if (a.length) alertsFor.set(user, a);
  }
  if (!alertsFor.size) return 0;

  // Respect the admin's switches: nothing for paused accounts or anyone with alerts or saved locations switched off,
  // and no incidents from map layers switched off for that person.
  const allowed = new Map<string, ((kind: string) => boolean) | null>();
  let ents: Map<string, Entitlements> | null = null;
  try { ents = await entitlementsMany([...alertsFor.keys()]); } catch { ents = null; }
  for (const user of alertsFor.keys()) {
    const e = ents?.get(user);
    if (!e) { allowed.set(user, () => true); continue; }
    const f = e.features;
    allowed.set(user, e.access && f.alerts !== false && f.locations !== false && f.map !== false
      ? (kind) => f[layerKey(kind)] !== false : null);
  }

  let sent = 0;
  // Bookkeeping is written once at the end rather than after every notification.
  const delivered = new Set<number>(), failed = new Set<number>(), gone = new Set<number>();
  for (const s of subs) {
    const ok = allowed.get(s.user_id);
    if (!ok) continue;
    const mine = (alertsFor.get(s.user_id) ?? []).filter((a) => a.incident.severity >= s.min_severity && ok(a.incident.kind))
      .sort((a, b) => b.incident.severity - a.incident.severity || a.distanceKm - b.distanceKm);
    if (!mine.length) continue;
    const batches = mine.length > 3 ? [mine] : mine.map((a) => [a]);
    for (const batch of batches) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payloadFor(batch)), {
          TTL: 3 * 3600, urgency: batch.some((a) => a.incident.severity >= 4) ? "high" : "normal", timeout: 8000,
          vapidDetails: { subject: "https://whatsnewpeeps.vercel.app/", publicKey: k.publicKey, privateKey: k.privateKey },
        });
        sent++;
        delivered.add(s.id);
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) { gone.add(s.id); break; } // browser unsubscribed
        failed.add(s.id);
        console.error("Push notification failed", status ?? (e as Error).message);
        break;
      }
    }
  }
  if (delivered.size) await db`update push_subscription set last_sent_at = now(), failures = 0 where id = any(${[...delivered]}::bigint[])`;
  if (failed.size) await db`update push_subscription set failures = failures + 1 where id = any(${[...failed].filter((id) => !delivered.has(id))}::bigint[])`;
  if (gone.size) await db`delete from push_subscription where id = any(${[...gone]}::bigint[])`;
  return sent;
}
