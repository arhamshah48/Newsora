import type { NextRequest } from "next/server";
import { requireUser, type SessionUser } from "@/server/auth";

/** Location endpoints are for signed-in accounts; each person only ever sees and changes their own. */
export const guard = (req: NextRequest, write: boolean): Promise<SessionUser | Response> =>
  requireUser(req, write, "Sign in to manage saved locations");
