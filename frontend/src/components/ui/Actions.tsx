"use client";

import { useState } from "react";
import clsx from "clsx";
import { Bookmark, BookmarkCheck, Check, Link2, Share2 } from "lucide-react";
import { useSaved, type SavedItem } from "@/lib/storage";

export function SaveButton({ item, label = false, className }: { item: Omit<SavedItem, "savedAt">; label?: boolean; className?: string }) {
  const { isSaved, toggle } = useSaved();
  const saved = isSaved(item.key);
  return (
    <button
      type="button"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(item); }}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved stories" : "Save story"}
      title={saved ? "Saved on this device" : "Save on this device"}
      className={clsx(label ? "btn" : "rounded p-1 text-muted hover:bg-raised hover:text-ink", saved && "text-accent", className)}
    >
      {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
      {label && <span>{saved ? "Saved" : "Save story"}</span>}
    </button>
  );
}

export function ShareButtons({ title, path }: { title: string; path: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => (typeof window === "undefined" ? path : new URL(path, window.location.origin).toString());
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked */ }
  };
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title, url: url() }); } catch { /* cancelled */ }
    } else {
      copy();
    }
  };
  return (
    <>
      <button type="button" className="btn" onClick={share}><Share2 className="h-4 w-4" /> Share</button>
      <button type="button" className="btn" onClick={copy} aria-live="polite">
        {copied ? <Check className="h-4 w-4 text-accent" /> : <Link2 className="h-4 w-4" />} {copied ? "Copied" : "Copy link"}
      </button>
    </>
  );
}
