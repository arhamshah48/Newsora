/**
 * The welcome email sent once, after an account is created. Inline styles and a single table so it looks
 * right in Gmail and Outlook. Nothing in it is tracked: no pixels, no redirect links.
 */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const POINTS: [string, string][] = [
  ["Live map", "Police calls, weather warnings, road closures, power outages and wildfires near you, as they come in."],
  ["Your countries first", "News from the countries you follow, ranked by how many independent sources cover it and how much people there trust them."],
  ["Alerts for your places", "Save a home, office or school on the map and get a phone alert when something happens nearby."],
  ["Daily briefing", "A short summary of the day for your saved places, ready to read or send on."],
];

export function welcomeEmail(p: { name: string; url: string; email: string }) {
  const url = p.url.replace(/\/+$/, "");
  const subject = `Welcome to ${p.name}`;
  const text = [
    `Welcome to ${p.name}`,
    "",
    "Your account is ready. Here is what you can do:",
    "",
    ...POINTS.map(([t, d]) => `- ${t}: ${d}`),
    "",
    `Open ${p.name}: ${url}/`,
    "",
    "To start, choose the countries you follow, then save a place on the map to get alerts near it.",
    "",
    `You're getting this because an account was created on ${p.name} with ${p.email}. If that wasn't you, reply to this email and we'll remove it.`,
  ].join("\n");

  const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const rows = POINTS.map(([t, d]) => `
          <tr><td style="padding:0 0 14px 0;${font}">
            <div style="font-size:15px;font-weight:600;color:#1E242B">${esc(t)}</div>
            <div style="font-size:14px;line-height:21px;color:#4B5563">${esc(d)}</div>
          </td></tr>`).join("");
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F3F4F6">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F4F6">
    <tr><td align="center" style="padding:28px 12px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:10px;overflow:hidden">
        <tr><td style="background:#16171C;padding:22px 28px;${font}">
          <span style="font-size:22px;font-weight:700;color:#FFFFFF;letter-spacing:-0.3px">${esc(p.name)}</span><span style="font-size:22px;font-weight:700;color:#E65127">.</span>
        </td></tr>
        <tr><td style="padding:28px 28px 8px 28px;${font}">
          <h1 style="margin:0 0 10px 0;font-size:24px;line-height:30px;color:#1E242B">Welcome to ${esc(p.name)}</h1>
          <p style="margin:0 0 22px 0;font-size:15px;line-height:23px;color:#374151">Your account is ready. Here is what you can do:</p>
        </td></tr>
        <tr><td style="padding:0 28px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-left:3px solid #E65127;padding-left:14px">${rows}
          </table>
        </td></tr>
        <tr><td style="padding:12px 28px 6px 28px;${font}">
          <a href="${esc(url)}/" style="display:inline-block;background:#1E242B;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:600;padding:12px 22px;border-radius:6px">Open ${esc(p.name)}</a>
        </td></tr>
        <tr><td style="padding:14px 28px 26px 28px;${font}">
          <p style="margin:0;font-size:14px;line-height:21px;color:#4B5563">To start, choose the countries you follow, then save a place on the map to get alerts near it.</p>
        </td></tr>
        <tr><td style="padding:16px 28px;border-top:1px solid #E5E7EB;${font}">
          <p style="margin:0;font-size:12px;line-height:18px;color:#6B7280">You're getting this because an account was created on ${esc(p.name)} with ${esc(p.email)}. If that wasn't you, reply to this email and we'll remove it.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
  return { subject, html, text };
}
