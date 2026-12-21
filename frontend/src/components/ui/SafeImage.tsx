"use client";

import { useState } from "react";
import clsx from "clsx";
import { safeHref } from "@/lib/format";

/**
 * Publisher images are loaded directly from the publisher (https only, no referrer). If an image
 * fails or is missing, a neutral block is shown instead of a stock picture.
 * Images load lazily (only when scrolled near); pass `priority` for the one hero image at the top of a page.
 */
export default function SafeImage({ src, alt, className, priority = false }:
  { src: string | null | undefined; alt: string; className?: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  const url = safeHref(src);
  if (!url || failed || !url.startsWith("https://")) {
    return <div aria-hidden className={clsx("bg-raised", className)} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"}
         decoding="async" referrerPolicy="no-referrer"
         onError={() => setFailed(true)} className={clsx("object-cover", className)} />
  );
}
