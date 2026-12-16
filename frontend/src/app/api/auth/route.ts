import type { NextRequest } from "next/server";
import { z } from "zod";
import { handler, json } from "@/server/http";
import {
  adminConfigured, clearSessionCookie, isAdminSession, loginThrottled, passwordMatches, recordFailedLogin, sameOrigin, setSessionCookie,
} from "@/server/auth";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const Login = z.object({ password: z.string().min(1).max(200) });

/** Whether admin sign-in is available on this deployment, and whether this browser is signed in. */
export const GET = handler(async (req: NextRequest) => json({ configured: adminConfigured(), admin: isAdminSession(req) }));

export const POST = handler(async (req: NextRequest) => {
  if (!adminConfigured()) return json({ error: "Admin sign-in is not set up on this site" }, { status: 404 });
  if (!sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  if (await loginThrottled(req)) {
    const r = json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
    r.headers.set("Retry-After", "900");
    return r;
  }
  const parsed = Login.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !passwordMatches(parsed.data.password)) {
    await recordFailedLogin(req);
    return json({ error: "Wrong password" }, { status: 401 });
  }
  const res = json({ configured: true, admin: true });
  setSessionCookie(res);
  return res;
});

export const DELETE = handler(async (req: NextRequest) => {
  if (!sameOrigin(req)) return json({ error: "Forbidden" }, { status: 403 });
  const res = json({ configured: adminConfigured(), admin: false });
  clearSessionCookie(res);
  return res;
});
