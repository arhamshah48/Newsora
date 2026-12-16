import { tokens } from "./text";

export interface Signature { tf: Map<string, number>; titleTokens: Set<string>; distinctive: Set<string> }

export function signature(title: string | null, description: string | null, geoTokens: Set<string>): Signature {
  const tt = tokens(title);
  const tf = new Map<string, number>();
  for (const t of tt) tf.set(t, (tf.get(t) ?? 0) + 2);
  for (const t of tokens(description)) tf.set(t, (tf.get(t) ?? 0) + 1);
  const distinctive = new Set([...tf.keys()].filter((t) => !geoTokens.has(t)));
  return { tf, titleTokens: new Set(tt), distinctive };
}

export function cosine(a: Map<string, number>, b: Map<string, number>): number {
  if (!a.size || !b.size) return 0;
  let dot = 0, na = 0, nb = 0;
  for (const [k, v] of a) { na += v * v; const w = b.get(k); if (w) dot += v * w; }
  for (const v of b.values()) nb += v * v;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function overlap(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const s of a) if (b.has(s)) inter++;
  return inter / Math.min(a.size, b.size);
}

export function sharedDistinctive(a: Signature, b: Signature): number {
  let n = 0;
  for (const s of a.distinctive) if (b.distinctive.has(s)) n++;
  return n;
}

/** Score in [0,1]; 0 unless the reports share at least two non-geographic terms, so stories that only mention the same country never merge. */
export function similarity(a: Signature, b: Signature): number {
  if (sharedDistinctive(a, b) < 2) return 0;
  return 0.55 * cosine(a.tf, b.tf) + 0.45 * overlap(a.titleTokens, b.titleTokens);
}
