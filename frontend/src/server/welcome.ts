import { sql } from "./db";
import { mailConfigured, sendMail } from "./mailer";
import { logActivity } from "./entitlements";
import { welcomeEmail } from "@/lib/welcomeEmail";
import { BRAND } from "@/lib/brand";

/**
 * Sends the welcome email to a new account, once. The row is claimed before sending so two sign-in requests
 * can't both send it; if sending fails the claim is dropped, and the next sign-in within a day tries again.
 */
export async function sendWelcome(user: { id: string; email: string | null | undefined; createdAt: string | Date }) {
  try {
    if (!mailConfigured() || !user.email) return;
    // Only accounts made in the last day: older accounts never get a surprise welcome.
    if (Date.now() - new Date(user.createdAt).getTime() > 24 * 3600_000) return;
    const db = sql();
    const claimed = await db`insert into welcome_email (user_id) values (${user.id}) on conflict do nothing returning user_id`;
    if (!claimed.length) return;
    const ok = await sendMail({ to: user.email, ...welcomeEmail({ name: BRAND.name, url: BRAND.url, email: user.email }) });
    if (!ok) { await db`delete from welcome_email where user_id = ${user.id}`; return; }
    await logActivity({ id: user.id, email: user.email }, "welcome_sent");
  } catch (e) {
    console.error("welcome email failed", e instanceof Error ? e.message : e);
  }
}
