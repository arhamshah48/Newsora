/**
 * Builds the daily briefing email from an edited draft. The HTML uses inline styles and a plain
 * table so it survives pasting into Outlook and Gmail. Every piece of text is escaped (headlines come
 * from outside feeds) and only http(s) links are emitted.
 */

export interface BriefingItem { text: string; publisher: string; url: string | null }
export interface BriefingRow { officeId: string; name: string; addressLine: string; weather: string; news: BriefingItem[]; disruptions: string }
export interface BriefingDraft {
  greeting: string;
  intro: string;
  rows: BriefingRow[];
  national: BriefingItem[];
  references: { label: string; url: string }[];
  signoff: string;
}

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function safeLink(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    return (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password ? u.toString() : null;
  } catch {
    return null;
  }
}

const lines = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const html = (s: string) => lines(s).map(esc).join("<br>");

const FONT = "font-family:Calibri,Arial,Helvetica,sans-serif;";
const CELL = `${FONT}font-size:10.5pt;border:1px solid #bfbfbf;padding:6px 8px;vertical-align:top;`;
const HEAD = `${FONT}font-size:10.5pt;border:1px solid #bfbfbf;padding:6px 8px;background:#1f4e79;color:#ffffff;text-align:left;`;
const LINK = "color:#0563c1;text-decoration:underline;";

/** "Text. Publisher" with the publisher name as the link, the way the briefing has always read. */
function itemHtml(i: BriefingItem): string {
  const text = esc(i.text.trim());
  const href = safeLink(i.url);
  const pub = i.publisher.trim() || (href ? new URL(href).hostname.replace(/^www\./, "") : "");
  if (!pub) return text;
  return href ? `${text} <a href="${esc(href)}" style="${LINK}">${esc(pub)}</a>` : `${text} (${esc(pub)})`;
}
function itemText(i: BriefingItem): string {
  const href = safeLink(i.url);
  const pub = i.publisher.trim();
  return [i.text.trim(), pub && href ? `${pub}: ${href}` : pub || href || ""].filter(Boolean).join(" ");
}

export function briefingHtml(d: BriefingDraft): string {
  const rows = d.rows.map((r) => `
    <tr>
      <td style="${CELL}"><b>${esc(r.name)}</b>${r.addressLine.trim() ? `<br>${html(r.addressLine)}` : ""}</td>
      <td style="${CELL}">${html(r.weather)}</td>
      <td style="${CELL}">${r.news.filter((n) => n.text.trim()).map(itemHtml).join("<br>") || "No notable local news."}</td>
      <td style="${CELL}">${html(r.disruptions) || "None reported."}</td>
    </tr>`).join("");
  const national = d.national.filter((n) => n.text.trim());
  const refs = d.references.flatMap((r) => { const href = safeLink(r.url); return href && r.label.trim() ? [{ label: r.label.trim(), href }] : []; });
  return `<div style="${FONT}font-size:11pt;color:#1f1f1f;">
  ${d.greeting.trim() ? `<p style="margin:0 0 10px 0;">${esc(d.greeting.trim())}</p>` : ""}
  ${d.intro.trim() ? `<p style="margin:0 0 12px 0;">${html(d.intro)}</p>` : ""}
  <table cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #bfbfbf;">
    <tr><th style="${HEAD}">Location</th><th style="${HEAD}">Weather</th><th style="${HEAD}">Local News</th><th style="${HEAD}">Disruptions</th></tr>${rows}
  </table>
  ${national.length ? `<p style="margin:14px 0 4px 0;"><b>National News</b></p>
  <ul style="margin:0 0 0 18px;padding:0;">${national.map((n) => `<li style="margin:0 0 3px 0;">${itemHtml(n)}</li>`).join("")}</ul>` : ""}
  ${refs.length ? `<p style="margin:14px 0 4px 0;"><b>Reference Links:</b></p>
  <p style="margin:0;">${refs.map((r) => `<a href="${esc(r.href)}" style="${LINK}">${esc(r.label)}</a>`).join("<br>")}</p>` : ""}
  ${d.signoff.trim() ? `<p style="margin:14px 0 0 0;">${html(d.signoff)}</p>` : ""}
</div>`;
}

export function briefingText(d: BriefingDraft): string {
  const out: string[] = [];
  if (d.greeting.trim()) out.push(d.greeting.trim(), "");
  if (d.intro.trim()) out.push(d.intro.trim(), "");
  for (const r of d.rows) {
    out.push(`${r.name}${r.addressLine.trim() ? ` – ${lines(r.addressLine).join(", ")}` : ""}`);
    out.push(`  Weather: ${lines(r.weather).join(", ") || "—"}`);
    const news = r.news.filter((n) => n.text.trim());
    out.push(`  Local news: ${news.length ? news.map(itemText).join(" | ") : "No notable local news."}`);
    out.push(`  Disruptions: ${lines(r.disruptions).join(" ") || "None reported."}`, "");
  }
  const national = d.national.filter((n) => n.text.trim());
  if (national.length) { out.push("National News"); for (const n of national) out.push(`- ${itemText(n)}`); out.push(""); }
  const refs = d.references.filter((r) => r.label.trim() && safeLink(r.url));
  if (refs.length) { out.push("Reference Links:"); for (const r of refs) out.push(`${r.label.trim()}: ${safeLink(r.url)}`); out.push(""); }
  if (d.signoff.trim()) out.push(d.signoff.trim());
  return out.join("\n").trim() + "\n";
}

// ---------------------------------------------------------------- defaults from the suggestions

export interface WeatherLike { temperatureC: number | null; condition: string | null; windDir: string | null; windKmh: number | null; gustKmh: number | null; forecastSummary: string | null; warnings: string[] }

/** "0°C, Cloudy" / "NW 17 km/h" — the same two lines the briefing uses. */
export function weatherLines(w: WeatherLike | null): string {
  if (!w) return "";
  const first = [w.temperatureC != null ? `${Math.round(w.temperatureC)}°C` : null, w.condition ?? w.forecastSummary].filter(Boolean).join(", ");
  const wind = w.windKmh != null
    ? (w.windKmh === 0 ? "Calm" : `${w.windDir ? `${w.windDir} ` : ""}${Math.round(w.windKmh)} km/h${w.gustKmh ? `, gusts ${Math.round(w.gustKmh)}` : ""}`)
    : "";
  return [first, wind].filter(Boolean).join("\n");
}

const PRECIP = /(snow|flurr|rain|drizzle|shower|freezing|ice|sleet|fog|thunder|storm|wind|blizzard|squall)/i;

export function defaultDisruptions(w: WeatherLike | null, items: { text: string; kind: string; severity: number }[]): string {
  const parts: string[] = [];
  if (w?.forecastSummary && PRECIP.test(w.forecastSummary)) parts.push(`${w.forecastSummary.replace(/\.$/, "")} forecast today.`);
  for (const warn of w?.warnings ?? []) parts.push(`${warn.replace(/\.$/, "")} in effect.`);
  for (const i of items) {
    if (i.kind === "WEATHER" && !parts.some((p) => p.toLowerCase().includes(i.text.toLowerCase()))) parts.push(`${i.text.replace(/\.$/, "")} in effect.`);
  }
  for (const i of items.filter((x) => ((x.kind === "ROAD" || x.kind === "POLICE") && x.severity >= 3) || (x.kind === "POWER" && x.severity >= 2) || (x.kind === "FIRE" && x.severity >= 2)).slice(0, 2)) parts.push(`${i.text.replace(/\.$/, "")}.`);
  return parts.join(" ");
}

/** First two parts of a geocoded address ("3350, American Drive, …" → "3350 American Drive"). */
export function shortAddress(address: string | null | undefined): string {
  if (!address) return "";
  const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2 && /^\d+[a-z]?$/i.test(parts[0])) return `${parts[0]} ${parts[1]}`;
  return parts[0] ?? "";
}
