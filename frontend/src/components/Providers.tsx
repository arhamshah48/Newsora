"use client";

import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/storage";

interface LiveState { connected: boolean; lastPush: number | null }
const LiveContext = createContext<LiveState>({ connected: false, lastPush: null });
export const useLive = () => useContext(LiveContext);

/**
 * Keeps the UI current without page reloads: an SSE connection receives "update" events from the
 * backend after each successful ingestion; a status poll is the fallback if SSE is blocked by a proxy.
 */
function LiveUpdates({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { prefs } = usePrefs();
  const [state, setState] = useState<LiveState>({ connected: false, lastPush: null });
  const lastSeen = useRef<string | null | undefined>(undefined);

  const status = useQuery({
    queryKey: ["status"],
    queryFn: ({ signal }) => api.status(signal),
    refetchInterval: prefs.autoUpdate ? 60_000 : false,
  });

  // Fallback: if the backend's last successful update moved, refetch everything.
  useEffect(() => {
    const ts = status.data?.lastSuccessfulUpdate;
    if (status.data === undefined) return;
    if (lastSeen.current !== undefined && ts !== lastSeen.current && prefs.autoUpdate) {
      qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "status" });
    }
    lastSeen.current = ts ?? null;
  }, [status.data, qc, prefs.autoUpdate]);

  useEffect(() => {
    if (!prefs.autoUpdate || typeof EventSource === "undefined") {
      setState((s) => ({ ...s, connected: false }));
      return;
    }
    const url = process.env.NEXT_PUBLIC_STREAM_URL || "/api/stream";
    const es = new EventSource(url);
    es.addEventListener("hello", () => setState((s) => ({ ...s, connected: true })));
    es.addEventListener("update", () => {
      setState({ connected: true, lastPush: Date.now() });
      qc.invalidateQueries();
    });
    es.onerror = () => setState((s) => ({ ...s, connected: false })); // EventSource retries automatically
    return () => es.close();
  }, [prefs.autoUpdate, qc]);

  return <LiveContext.Provider value={state}>{children}</LiveContext.Provider>;
}

function ThemeSync() {
  const { prefs } = usePrefs();
  useEffect(() => {
    document.documentElement.classList.toggle("light", prefs.theme === "light");
    document.documentElement.classList.toggle("dark", prefs.theme !== "light");
  }, [prefs.theme]);
  return null;
}

export default function Providers({ children }: { children: ReactNode }) {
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
      <ThemeSync />
      <LiveUpdates>{children}</LiveUpdates>
    </QueryClientProvider>
  );
}
