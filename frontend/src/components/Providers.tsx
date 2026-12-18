"use client";

import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/storage";
import AlertNotifier from "@/components/dashboard/AlertNotifier";
import { applyTheme } from "@/lib/themes";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import GlobeLoader from "@/components/brand/GlobeLoader";
import { useProfile } from "@/lib/profile";
import { SiteProvider, useTheme } from "@/lib/site";
import type { SiteConfig } from "@/lib/siteConfig";
import Banner from "@/components/layout/Banner";

interface LiveState { connected: boolean; lastPush: number | null }
const LiveContext = createContext<LiveState>({ connected: false, lastPush: null });
export const useLive = () => useContext(LiveContext);

/**
 * Keeps the UI current without page reloads. The status endpoint is polled; when the time of the last
 * successful collection moves, every cached query is refetched. (Polling rather than a held-open
 * stream, so it works on serverless hosting.)
 */
function LiveUpdates({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { prefs } = usePrefs();
  const [lastPush, setLastPush] = useState<number | null>(null);
  const lastSeen = useRef<string | null | undefined>(undefined);

  const status = useQuery({
    queryKey: ["status"],
    queryFn: ({ signal }) => api.status(signal),
    refetchInterval: prefs.autoUpdate ? 30_000 : false,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    const ts = status.data?.lastSuccessfulUpdate;
    if (status.data === undefined) return;
    if (lastSeen.current !== undefined && ts !== lastSeen.current && prefs.autoUpdate) {
      setLastPush(Date.now());
      qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "status" });
    }
    lastSeen.current = ts ?? null;
  }, [status.data, qc, prefs.autoUpdate]);

  const connected = prefs.autoUpdate && status.isSuccess && !status.isError;
  return <LiveContext.Provider value={{ connected, lastPush }}>{children}</LiveContext.Provider>;
}

function ThemeSync() {
  const { theme } = useTheme();
  const first = useRef(true);
  useEffect(() => {
    const el = document.documentElement;
    // Cross-fade when the reader switches themes (not on first load).
    if (!first.current) { el.classList.add("theme-fade"); window.setTimeout(() => el.classList.remove("theme-fade"), 260); }
    first.current = false;
    applyTheme(theme);
  }, [theme]);
  return null;
}

/** A signed-in account must pick its countries before anything else (the welcome page asks). */
function ProfileGate() {
  const pathname = usePathname();
  const router = useRouter();
  const profile = useProfile();
  const missing = profile.data && !profile.data.countries?.length;
  useEffect(() => {
    if (!missing || OPEN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return;
    router.replace(`/welcome?next=${encodeURIComponent(pathname + window.location.search)}`);
  }, [missing, pathname, router]);
  // The loading screen: covers the app until we know whose news to show (and while sending a new account to /welcome).
  const open = OPEN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (profile.isPending || (missing && !open)) return <GlobeLoader full label="Loading your news" />;
  return null;
}
/** Reports each page opened, for the admin's activity log. */
function PageViews() {
  const pathname = usePathname();
  const search = useSearchParams();
  const q = search.toString();
  useEffect(() => {
    const path = (pathname + (q ? `?${q}` : "")).slice(0, 300);
    void fetch("/api/activity", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }), keepalive: true })
      .catch(() => undefined);
  }, [pathname, q]);
  return null;
}

const OPEN_PATHS = ["/welcome", "/about", "/settings", "/account"];

export default function Providers({ children, signedIn, site }: { children: ReactNode; signedIn: boolean; site: SiteConfig }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 10 * 60_000,
        retry: (count, err: unknown) => count < 2 && !(err instanceof Error && "status" in err && (err as { status: number }).status === 404),
        refetchOnWindowFocus: true,
      },
    },
  }));
  return (
    <QueryClientProvider client={client}>
     <SiteProvider value={site}>
      <ThemeSync />
      <Banner signedIn={signedIn} />
      {signedIn ? <>
        <ProfileGate />
        <Suspense fallback={null}><PageViews /></Suspense>
        <AlertNotifier />
        <LiveUpdates>{children}</LiveUpdates>
      </> : children}
     </SiteProvider>
    </QueryClientProvider>
  );
}
