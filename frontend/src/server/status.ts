import { config } from "./config";
import { cached } from "./cache";
import { sql } from "./db";
import type { Status } from "@/lib/types";

/**
 * Real pipeline health. `lastSuccessfulUpdate` is the finish time of the last run in which at least one
 * provider responded; `stale` turns true when that is older than three general collection intervals
 * (floored at 30 minutes, since the external scheduler fires every few minutes).
 */
export async function status(): Promise<Status> {
  // Every open tab polls this; one instance answers them all from a 15-second copy.
  const s = await cached("status", 15_000, load);
  return { ...s, serverTime: new Date().toISOString() };
}

async function load(): Promise<Status> {
  const db = sql();
  const [last, attempt, stored, sources] = await Promise.all([
    db<{ t: Date | null }[]>`select max(finished_at) as t from ingestion_run where success`,
    db<{ t: Date | null }[]>`select max(started_at) as t from ingestion_run`,
    // Counting stored articles scans the table, and the number only matters roughly: refresh it every 5 minutes.
    cached("article:count", 5 * 60_000, () => db<{ n: number }[]>`select count(*)::int as n from article where not archived`),
    db<{ id: number; name: string; source_type: string; feed_url: string; active: boolean; consecutive_failures: number;
      last_success_at: Date | null; last_attempt_at: Date | null; last_error: string | null; backoff_until: Date | null; last_item_count: number }[]>`
      select id, name, source_type, feed_url, active, consecutive_failures, last_success_at, last_attempt_at, last_error,
             backoff_until, last_item_count
      from news_source order by name, id`,
  ]);
  const lastOk = last[0]?.t ?? null;
  const staleAfter = Math.max(config.schedule.generalMs * 3, 30 * 60_000);
  const providers = sources.map((s) => {
    let host: string | null = null;
    try { host = new URL(s.feed_url).hostname; } catch { /* invalid stored URL */ }
    return {
      id: s.id, name: s.name, type: s.source_type, host, active: s.active,
      healthy: s.active && s.consecutive_failures === 0 && s.last_success_at != null,
      lastSuccessAt: s.last_success_at?.toISOString() ?? null, lastAttemptAt: s.last_attempt_at?.toISOString() ?? null,
      lastError: s.last_error, consecutiveFailures: s.consecutive_failures, backoffUntil: s.backoff_until?.toISOString() ?? null,
      lastItemCount: s.last_item_count,
    };
  });
  return {
    lastSuccessfulUpdate: lastOk?.toISOString() ?? null,
    lastAttempt: attempt[0]?.t?.toISOString() ?? null,
    stale: !lastOk || lastOk.getTime() < Date.now() - staleAfter,
    aiEnabled: config.ai.enabled,
    aiModel: config.ai.enabled ? config.ai.model : null,
    storedArticles: stored[0].n,
    providersHealthy: providers.filter((p) => p.healthy).length,
    providersTotal: providers.filter((p) => p.active).length,
    liveClients: 0,
    serverTime: new Date().toISOString(),
    providers,
  };
}
