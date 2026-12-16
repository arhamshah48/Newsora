"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ExternalLink, Trash2 } from "lucide-react";
import { useSaved } from "@/lib/storage";
import { safeHref } from "@/lib/format";
import PageHeader from "@/components/pages/PageHeader";
import SafeImage from "@/components/ui/SafeImage";
import TimeAgo from "@/components/ui/TimeAgo";
import { ShareButtons } from "@/components/ui/Actions";
import { EmptyState } from "@/components/ui/States";

export default function SavedPage() {
  const { items, remove, clear } = useSaved();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div>
      <PageHeader eyebrow="Stored in this browser" title="Saved Stories">
        Saved stories stay in this browser only. There are no accounts, so they don&apos;t sync to your other devices and are lost if you clear your browser data.
      </PageHeader>
      {mounted && items.length > 0 && (
        <div className="mb-4 flex justify-end">
          <button className="btn" onClick={() => { if (window.confirm(`Remove all ${items.length} saved stories?`)) clear(); }}>
            <Trash2 className="h-3.5 w-3.5" /> Clear all
          </button>
        </div>
      )}
      {mounted && items.length === 0 && (
        <EmptyState title="Nothing saved yet">Use the bookmark icon on any story to keep it here for later.</EmptyState>
      )}
      <ul className="divide-y divide-line">
        {mounted && items.map((it) => {
          const path = it.kind === "story" ? `/story/${it.id}` : `/article/${it.id}`;
          const original = safeHref(it.url);
          return (
            <li key={it.key} className="flex gap-3 py-4">
              {it.imageUrl && <SafeImage src={it.imageUrl} alt="" className="hidden h-[72px] w-[112px] shrink-0 rounded sm:block" />}
              <div className="min-w-0 flex-1">
                <Link href={path} className="headline link-quiet text-base leading-snug">{it.title}</Link>
                {it.summary && <p className="mt-1 line-clamp-2 text-sm text-muted">{it.summary}</p>}
                <p className="mt-1 text-xs text-faint">
                  {it.publisher && <>{it.publisher} · </>}{it.publishedAt && <TimeAgo iso={it.publishedAt} />} · saved <TimeAgo iso={it.savedAt} />
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {original && <a className="btn px-2 py-1 text-xs" href={original} target="_blank" rel="noopener noreferrer nofollow">Original <ExternalLink className="h-3 w-3" /></a>}
                  <ShareButtons title={it.title} path={path} />
                  <button className="btn px-2 py-1 text-xs" onClick={() => remove(it.key)}>Remove</button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
