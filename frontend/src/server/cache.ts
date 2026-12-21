/**
 * Small in-process cache for data that rarely changes (categories, source weights, counts).
 * Each server instance keeps its own copy for `ttlMs`; concurrent callers share one in-flight load,
 * and a failed load is not cached.
 */
const store = new Map<string, { at: number; value: Promise<unknown> }>();

export function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as Promise<T>;
  const value = load();
  store.set(key, { at: Date.now(), value });
  value.catch(() => { if (store.get(key)?.value === value) store.delete(key); });
  return value;
}

/** Drop cached entries whose key starts with `prefix`, after an admin change. */
export function invalidate(prefix: string) {
  for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k);
}
