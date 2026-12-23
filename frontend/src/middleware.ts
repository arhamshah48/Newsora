import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { featureFor, layerKey, LAYERS, type FeatureKey } from "@/lib/features";
import { entitlements, isAdminEmail, type Entitlements } from "@/server/entitlements";

/*
 * Everything except signing in and the About page needs an account. This runs before every page and API request
 * (and before the edge cache), checks the Supabase session in the HttpOnly cookies, and refreshes it when it is
 * close to expiring. Pages send a signed-out visitor to /signin and come back afterwards; APIs answer 401.
 * For a signed-in person it also applies the admin's switches: a paused account, or a feature switched off for
 * everyone or for that person, is refused here, before any page, API or cached response is served. It runs on
 * Node (not the edge) so it can read those switches from Postgres; they are cached for 20 seconds per server.
 */

// Pages that stay open even when a feature, or the account, is switched off.
const ALWAYS_OPEN = ["/api/auth", "/api/activity", "/paused", "/off", "/about", "/account"];
const alwaysOpen = (path: string) => ALWAYS_OPEN.some((p) => path === p || path.startsWith(`${p}/`));
// Where to land when the live map (the home page) is off.
const FALLBACK: [FeatureKey, string][] = [["news", "/news"], ["briefing", "/briefing"]];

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
  let who: { id: string; email: string | null } | null = null;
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
      if (signedIn) who = { id: String(data!.claims.sub), email: typeof data!.claims.email === "string" ? data!.claims.email : null };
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
    if (!who) return res;
    // The admin page and its API don't exist for anyone else (the operator API checks its own token).
    if ((path === "/admin" || path.startsWith("/admin/")) && !isAdminEmail(who.email)) {
      return withCookies(NextResponse.rewrite(new URL("/_not-found", req.url), { status: 404 }), res);
    }
    if (alwaysOpen(path)) return res;
    let ent: Entitlements;
    try {
      ent = await entitlements(who.id, who.email);
    } catch (e) {
      // The switches couldn't be read: let the request through rather than lock everyone out.
      console.error("entitlements failed", e instanceof Error ? e.message : e);
      return res;
    }
    const api = path.startsWith("/api/");
    if (!ent.access) {
      if (api) return refuse("Your account is paused. Contact the site's admin.", res);
      return withCookies(NextResponse.redirect(new URL("/paused", req.url)), res);
    }
    const feature = featureFor(path);
    if (feature && !ent.features[feature]) {
      if (api) return refuse("This feature is switched off for your account.", res);
      const fallback = path === "/" ? FALLBACK.find(([f]) => ent.features[f])?.[1] : undefined;
      const to = new URL(fallback ?? "/off", req.url);
      if (!fallback) to.searchParams.set("f", feature);
      return withCookies(NextResponse.redirect(to), res);
    }
    if (path === "/api/incidents") {
      // Map layers switched off for this reader are left out on the server, keyed in the (cached) address.
      const url = req.nextUrl.clone();
      const off = LAYERS.map(([k]) => k).filter((k) => !ent.features[layerKey(k)]);
      url.searchParams.delete("off");
      if (off.length) url.searchParams.set("off", off.join(","));
      return withCookies(NextResponse.rewrite(url), res);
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

function refuse(error: string, from: NextResponse) {
  return withCookies(NextResponse.json({ error }, { status: 403, headers: { "Cache-Control": "no-store" } }), from);
}

/** Keep any refreshed session cookies on a redirect. */
function withCookies(target: NextResponse, from: NextResponse) {
  for (const c of from.cookies.getAll()) target.cookies.set(c);
  return target;
}

export const config = {
  runtime: "nodejs",
  // Skip Next's own assets, icons, the service worker, the manifest and social images.
  matcher: [
    "/((?!_next/static|_next/image|brand/|geo/|favicon.ico|icon|apple-icon|manifest|sw.js|arham.webp|opengraph-image|twitter-image|robots.txt|sitemap.xml).*)",
  ],
};
