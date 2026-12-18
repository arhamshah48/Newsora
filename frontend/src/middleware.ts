import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/*
 * Everything except signing in and the About page needs an account. This runs before every page and API request
 * (and before the edge cache), checks the Supabase session in the HttpOnly cookies, and refreshes it when it is
 * close to expiring. Pages send a signed-out visitor to /signin and come back afterwards; APIs answer 401.
 */

// Exact paths: the sign-in page, About, the new-password page, session state and the About page's totals.
const PUBLIC_PAGES = new Set(["/signin", "/about", "/account/password", "/api/auth", "/api/about"]);
const PUBLIC_PREFIXES = [
  "/auth/",         // email-link and Google callbacks
  "/api/auth/",     // sign in, sign up, reset, session state
  "/api/cron/",     // scheduled collection (checks its own secret)
  "/api/admin/",    // operator tools (check their own token)
];

const isPublic = (path: string) => PUBLIC_PAGES.has(path) || PUBLIC_PREFIXES.some((p) => path.startsWith(p));

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  let res = NextResponse.next({ request: req });

  const url = process.env.SUPABASE_URL ?? "", key = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
  let signedIn = false;
  if (url && key && req.cookies.getAll().some((c) => c.name.startsWith("sb-"))) {
    const client = createServerClient(url, key, {
      cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" },
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) req.cookies.set(name, value);
          res = NextResponse.next({ request: req });
          for (const { name, value, options } of list) res.cookies.set(name, value, { ...options, httpOnly: true });
        },
      },
      auth: { flowType: "pkce", autoRefreshToken: false, detectSessionInUrl: false },
    });
    try {
      const { data, error } = await client.auth.getClaims();
      signedIn = !error && typeof data?.claims?.sub === "string";
    } catch {
      signedIn = false;
    }
  }

  if (signedIn) {
    // A signed-in visitor has no use for the sign-in form; send them on.
    if (path === "/signin") {
      const next = req.nextUrl.searchParams.get("next");
      const to = next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
      return withCookies(NextResponse.redirect(new URL(to, req.url)), res);
    }
    return res;
  }
  if (isPublic(path)) return res;

  if (path.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in to use Newsora" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const to = new URL("/signin", req.url);
  if (path !== "/") to.searchParams.set("next", path + req.nextUrl.search);
  return NextResponse.redirect(to);
}

/** Keep any refreshed session cookies on a redirect. */
function withCookies(target: NextResponse, from: NextResponse) {
  for (const c of from.cookies.getAll()) target.cookies.set(c);
  return target;
}

export const config = {
  // Skip Next's own assets, icons, the service worker, the manifest and social images.
  matcher: [
    "/((?!_next/static|_next/image|brand/|geo/|favicon.ico|icon|apple-icon|manifest|sw.js|opengraph-image|twitter-image|robots.txt|sitemap.xml).*)",
  ],
};
