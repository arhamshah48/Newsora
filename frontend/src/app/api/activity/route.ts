import type { NextRequest } from "next/server";
import { z } from "zod";
import { handler, json } from "@/server/http";
import { requireUser } from "@/server/auth";
import { sql } from "@/server/db";
import { logActivity } from "@/server/entitlements";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// A same-site path with an optional query, nothing else.
const PageView = z.object({ path: z.string().max(300).regex(/^\/[\w\-./%?=&,+~]*$/) });

/**
 * The browser reports each page a signed-in person opens, for the admin's activity log. A repeat of the same page
 * within 30 seconds, or more than 40 pages in a minute, is ignored.
 */
export const POST = handler(async (req: NextRequest) => {
  const user = await requireUser(req, true);
  if (user instanceof Response) return user;
  const parsed = PageView.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ ok: false }, { status: 400 });
  const [r] = await sql()<{ same: number; recent: number }[]>`
    select count(*) filter (where detail = ${parsed.data.path} and at > now() - interval '30 seconds')::int as same,
           count(*)::int as recent
    from activity where user_id = ${user.id} and kind = 'page' and at > now() - interval '1 minute'`;
  if (!r.same && r.recent < 40) await logActivity(user, "page", parsed.data.path);
  return json({ ok: true });
});
