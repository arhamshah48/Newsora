"use client";

import { useEffect, useState } from "react";
import { formatDateTime, timeAgo } from "@/lib/format";

/** Relative time that re-renders every 30s; full timestamp on hover. */
export default function TimeAgo({ iso, className }: { iso: string | null | undefined; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (!iso) return null;
  return (
    <time dateTime={iso} title={formatDateTime(iso)} className={className} suppressHydrationWarning>
      {now === null ? formatDateTime(iso) : timeAgo(iso, now)}
    </time>
  );
}
