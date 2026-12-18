"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

const n = (v: number) => v.toLocaleString("en-CA");

/** One sentence of live numbers, read from the same APIs the rest of the site uses. Says nothing until they load. */
export default function AboutLive() {
  const status = useQuery({ queryKey: ["status"], queryFn: () => api.status(), staleTime: 60_000 });
  const incidents = useQuery({
    queryKey: ["about-incidents"], staleTime: 60_000,
    queryFn: async () => {
      const res = await fetch("/api/incidents", { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("incidents");
      const body = (await res.json()) as { incidents?: { active?: boolean }[] };
      return (body.incidents ?? []).filter((i) => i.active).length;
    },
  });
  const s = status.data;
  if (!s || incidents.data == null) return <p className="skeleton h-5 w-full max-w-xl" aria-hidden />;
  return (
    <p className="text-sm text-muted">
      <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-accent align-middle motion-safe:animate-pulse" aria-hidden />
      Right now: <strong className="text-ink">{n(incidents.data)}</strong> active incidents on the map,{" "}
      <strong className="text-ink">{s.providersHealthy}</strong> of {s.providersTotal} sources reporting, and{" "}
      <strong className="text-ink">{n(s.storedArticles)}</strong> stories in the archive.
    </p>
  );
}
