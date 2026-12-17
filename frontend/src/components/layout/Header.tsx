"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Moon, RefreshCw, Search, Settings, Sun } from "lucide-react";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/storage";
import { useLive } from "@/components/Providers";
import Logo from "@/components/ui/Logo";
import TimeAgo from "@/components/ui/TimeAgo";

/** Honest freshness indicator: shows the real time of the last successful ingestion, and flags delays. */
function UpdateStatus() {
  const { data, isError } = useQuery({ queryKey: ["status"], queryFn: ({ signal }) => api.status(signal) });
  const live = useLive();
  const { prefs } = usePrefs();
  if (isError) return <span className="text-xs text-developing">Can&apos;t reach the news service</span>;
  if (!data) return <span className="text-xs text-faint">Checking for updates…</span>;
  if (!data.lastSuccessfulUpdate) {
    return <span className="text-xs text-developing" title="No news provider has responded yet">Waiting for the first news update</span>;
  }
  const liveOn = prefs.autoUpdate && live.connected && !data.stale;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted" title={`${data.providersHealthy} of ${data.providersTotal} sources responding`}>
      <span className={clsx("h-1.5 w-1.5 rounded-full", data.stale ? "bg-developing" : liveOn ? "animate-pulseDot bg-emerald-500" : "bg-faint")} aria-hidden />
      {data.stale ? "Updates delayed · last updated " : "Last updated "}
      <TimeAgo iso={data.lastSuccessfulUpdate} />
      {!prefs.autoUpdate && <span className="text-faint"> · auto-update off</span>}
    </span>
  );
}

function RefreshButton() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const onClick = async () => {
    setBusy(true);
    try {
      const r = await api.refresh();
      setMsg(r.message);
    } catch {
      setMsg("Couldn't reach the news service");
    }
    await qc.invalidateQueries();
    setBusy(false);
    setTimeout(() => setMsg(null), 4000);
  };
  return (
    <div className="relative">
      <button onClick={onClick} disabled={busy} className="group press rounded-md p-2 text-muted hover:bg-raised hover:text-ink" aria-label="Refresh news" title="Refresh">
        <RefreshCw className={clsx("h-4 w-4 transition-transform duration-500 group-hover:rotate-180", busy && "animate-spin")} />
      </button>
      {msg && <div role="status" className="absolute right-0 top-10 z-50 w-64 rounded-md border border-line bg-surface p-2 text-xs text-muted shadow-lg">{msg}</div>}
    </div>
  );
}

export default function Header() {
  const router = useRouter();
  const { prefs, update } = usePrefs();
  const [q, setQ] = useState("");
  const [today, setToday] = useState("");
  useEffect(() => {
    setToday(new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-bg/85 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-4 md:px-6">
        <div className="lg:hidden"><Logo /></div>
        <form
          role="search"
          className="ml-auto hidden max-w-md flex-1 md:block lg:ml-0"
          onSubmit={(e) => { e.preventDefault(); if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`); }}
        >
          <label className="relative block">
            <span className="sr-only">Search news</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search topics, countries, people, companies…"
              maxLength={200}
              className="h-9 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none"
            />
          </label>
        </form>
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden flex-col items-end leading-tight xl:flex">
            <span className="text-xs text-ink" suppressHydrationWarning>{today}</span>
            <UpdateStatus />
          </div>
          <div className="xl:hidden"><span className="hidden sm:inline"><UpdateStatus /></span></div>
          <RefreshButton />
          <button
            onClick={() => update({ theme: prefs.theme === "light" ? "dark" : "light" })}
            className="press rounded-md p-2 text-muted transition-transform hover:rotate-12 hover:bg-raised hover:text-ink"
            aria-label={prefs.theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          >
            {prefs.theme === "light" ? <Moon key="m" className="h-4 w-4 animate-popIn text-indigo-500" /> : <Sun key="s" className="h-4 w-4 animate-popIn text-amber-300" />}
          </button>
          <Link href="/settings" className="hidden rounded-md p-2 text-muted hover:bg-raised hover:text-ink sm:block" aria-label="Settings">
            <Settings className="h-4 w-4" />
          </Link>
        </div>
      </div>
      <div className="rule-gradient h-px rounded-none opacity-70" aria-hidden />
    </header>
  );
}
