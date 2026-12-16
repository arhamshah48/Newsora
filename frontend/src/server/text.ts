import { createHash } from "node:crypto";
import { decode } from "html-entities";

/**
 * Text helpers. Everything from external feeds is untrusted: it is reduced to plain text here
 * (markup, scripts and attributes dropped) before it is stored. The UI renders it as text only.
 */
export const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "if", "of", "to", "in", "on", "at", "by", "for", "with", "from", "as",
  "is", "are", "was", "were", "be", "been", "being", "has", "have", "had", "do", "does", "did", "it", "its",
  "this", "that", "these", "those", "he", "she", "they", "them", "his", "her", "their", "we", "our", "you",
  "your", "i", "not", "no", "yes", "so", "up", "out", "off", "into", "over", "under", "than", "then", "there",
  "here", "about", "after", "before", "amid", "during", "against", "between", "while", "who", "what", "when",
  "where", "why", "how", "which", "will", "would", "could", "should", "can", "may", "might", "must", "says",
  "said", "say", "new", "news", "live", "update", "updates", "latest", "report", "reports", "reported",
  "video", "watch", "photos", "pictures", "year", "years", "day", "days", "week", "weeks", "month", "months",
  "first", "last", "more", "most", "just", "also", "still", "now", "today", "yesterday", "tomorrow", "all",
  "any", "some", "one", "two", "three", "get", "gets", "got", "make", "makes", "made", "take", "takes",
  "back", "down", "only", "other", "people", "because", "via", "per", "very", "too", "own", "set", "sets",
  "like", "what's", "here's", "it's", "according", "around", "across", "big", "top", "next",
  "again", "us", "him", "my", "me", "time", "times", "way", "told", "tell", "tells",
]);

const WS = /\s+/g;

/** Strip all markup and collapse whitespace. Returns null for blank input. */
export function plainText(htmlOrText: string | null | undefined, maxLen: number): string | null {
  if (htmlOrText == null) return null;
  let s = String(htmlOrText);
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  s = s.replace(/<(script|style|iframe|object|noscript|template)[\s\S]*?<\/\1\s*>/gi, " ");
  s = s.replace(/<!--[\s\S]*?-->/g, " ");
  s = s.replace(/<\/?(p|div|br|li|h[1-6]|tr|blockquote)\b[^>]*>/gi, " ");
  s = s.replace(/<[^>]*>/g, "");
  s = decode(s);
  // A second pass catches markup that was entity-encoded in the feed (&lt;b&gt;).
  s = s.replace(/<[^>]*>/g, "");
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  s = s.replace(WS, " ").trim();
  if (!s) return null;
  return truncate(s, maxLen);
}

export function truncate(s: string, maxLen: number): string;
export function truncate(s: string | null, maxLen: number): string | null;
export function truncate(s: string | null, maxLen: number): string | null {
  if (s == null || s.length <= maxLen) return s;
  let cut = s.lastIndexOf(" ", maxLen - 1);
  if (cut < maxLen / 2) cut = maxLen - 1;
  return s.substring(0, cut).trim() + "…";
}

const PUBLISHER_SUFFIX = /\s+[|\-–—]\s+[^|\-–—]{2,40}$/;

/** Removes a trailing " - Publisher" suffix that aggregators append to headlines. */
export function stripPublisherSuffix(title: string, publisher: string | null): string {
  if (!publisher) return title;
  const m = PUBLISHER_SUFFIX.exec(title);
  if (m) {
    const suffix = m[0].replace(/^\s+[|\-–—]\s+/, "").toLowerCase();
    const pub = publisher.toLowerCase();
    if (pub.includes(suffix) || suffix.includes(pub)) return title.substring(0, m.index).trim();
  }
  return title;
}

export function normalizeTitle(title: string | null): string {
  if (!title) return "";
  return title.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, " ").replace(WS, " ").trim();
}

function stem(t: string): string {
  if (t.length > 5 && t.endsWith("ies")) return t.slice(0, -3) + "y";
  if (t.length > 4 && (t.endsWith("ches") || t.endsWith("shes") || t.endsWith("xes"))) return t.slice(0, -2);
  if (t.length > 4 && t.endsWith("s") && !t.endsWith("ss") && !t.endsWith("us") && !t.endsWith("is")) return t.slice(0, -1);
  return t;
}

/** Lower-cased, stop-word-free, lightly stemmed tokens. */
export function tokens(text: string | null | undefined): string[] {
  if (!text) return [];
  const out: string[] = [];
  for (const raw of text.toLowerCase().split(/[^\p{L}\p{N}']+/u)) {
    let t = raw.replace(/^'+|'+$/g, "");
    if (t.endsWith("'s")) t = t.slice(0, -2);
    if (t.length < 3 || STOPWORDS.has(t) || (/^\d+$/.test(t) && t.length < 4)) continue;
    out.push(stem(t));
  }
  return out;
}

export function sentences(text: string | null | undefined): string[] {
  if (!text || !text.trim()) return [];
  return text.trim().split(/(?<=[.!?])\s+(?=[\p{Lu}"'‘“])/u).map((s) => s.trim()).filter(Boolean);
}

export const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

/** Absolute http(s) URL with a host and no credentials, else null. */
export function safeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  // Feed values (and src attributes pulled from description HTML) can still carry entities such as &#038; or &amp;.
  const trimmed = (url.includes("&") ? decode(url) : url).trim();
  if (!trimmed || trimmed.length > 2000) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname || u.username || u.password) return null;
    return u.toString();
  } catch {
    return null;
  }
}

const TRACKING = /^(utm_[a-z]+|cmp|at_[a-z_]+|ref|rss|ito|guccounter|fbclid|gclid|ocid|traffic_source)(=.*)?$/;

/** Canonical form for duplicate detection: lower-case host without www, no fragment, no tracking params, no trailing slash. */
export function canonicalUrl(url: string): string {
  try {
    const u = new URL(url);
    const params = u.search.replace(/^\?/, "").split("&").filter((p) => p && !TRACKING.test(p.toLowerCase())).sort();
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const path = u.pathname.replace(/\/+$/, "");
    return host + path + (params.length ? "?" + params.join("&") : "");
  } catch {
    return url;
  }
}

export const urlHash = (url: string) => sha256(canonicalUrl(url));

export function joinCsv(items: Iterable<string> | null | undefined, maxLen: number): string | null {
  if (!items) return null;
  const list = [...new Set(items)];
  if (!list.length) return null;
  const s = list.join(", ");
  if (s.length <= maxLen) return s;
  const cut = s.lastIndexOf(", ", maxLen);
  return s.substring(0, cut > 0 ? cut : maxLen);
}

export function splitCsv(s: string | null | undefined): string[] {
  if (!s || !s.trim()) return [];
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}

/** Escape a phrase for use inside a RegExp. */
export const reEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
