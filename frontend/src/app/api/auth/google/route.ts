import type { NextRequest } from "next/server";
import { handler, json } from "@/server/http";
import { authConfigured, sameOrigin, siteOrigin, supabase } from "@/server/auth";
import { googleEnabled, safeNext } from "@/server/authFlows";
import { config } from "@/server/config";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Starts "Continue with Google": returns the address to send the browser to (Supabase, then Google). */
export const POST = handler(async (req: NextRequest) => {
  if (!authConfigured() || !(await googleEnabled())) return json({ error: "Google sign-in isn't turned on" }, { status: 404 });
  if (!sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { next?: unknown } | null;
  const next = safeNext(body?.next);
  const { data, error } = await (await supabase()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteOrigin(req)}/auth/callback?next=${encodeURIComponent(next)}`, skipBrowserRedirect: true },
  });
  if (error || !data.url) return json({ error: "Couldn't start Google sign-in. Try again." }, { status: 502 });
  const url = new URL(data.url);
  if (url.origin !== new URL(config.supabaseUrl).origin) return json({ error: "Couldn't start Google sign-in." }, { status: 502 });
  return json({ url: url.toString() });
});
