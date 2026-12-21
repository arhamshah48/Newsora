import nodemailer, { type Transporter } from "nodemailer";
import { BRAND } from "@/lib/brand";

/*
 * Outgoing email over SMTP, for the app's own messages (Supabase sends the sign-in emails itself).
 * Configured with SMTP_USER and SMTP_PASSWORD (for Gmail: the address and an app password), plus SMTP_HOST,
 * SMTP_PORT and SMTP_FROM when not using Gmail. Unset means email is off and nothing is sent.
 */

const env = (k: string) => process.env[k]?.trim() || "";

export const mailConfigured = () => !!(env("SMTP_USER") && env("SMTP_PASSWORD"));

let transport: Transporter | null = null;
function smtp(): Transporter {
  if (transport) return transport;
  const port = Number(env("SMTP_PORT") || 465);
  transport = nodemailer.createTransport({
    host: env("SMTP_HOST") || "smtp.gmail.com",
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user: env("SMTP_USER"), pass: env("SMTP_PASSWORD") },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transport;
}

export interface Mail { to: string; subject: string; html: string; text: string }

/** Sends one email. Returns whether it went; never throws. */
export async function sendMail(m: Mail): Promise<boolean> {
  if (!mailConfigured()) return false;
  try {
    const from = env("SMTP_FROM") || `${BRAND.name} <${env("SMTP_USER")}>`;
    await smtp().sendMail({ from, to: m.to, subject: m.subject, html: m.html, text: m.text });
    return true;
  } catch (e) {
    console.error("email failed", e instanceof Error ? e.message : e);
    return false;
  }
}
