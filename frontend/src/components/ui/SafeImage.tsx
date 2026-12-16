"use client";

import { useState } from "react";
import clsx from "clsx";
import { safeHref } from "@/lib/format";

/**
 * Publisher images are loaded directly from the publisher (https only, no referrer). If an image
 * fails or is missing, a neutral block is shown instead of a stock picture.
 */
export default function SafeImage({ src, alt, className }: { src: string | null | undefined; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const url = safeHref(src);
  if (!url || failed || !url.startsWith("https://")) {
    return <div aria-hidden className={clsx("bg-gradient-to-br from-raised to-surface", className)} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer"
         onError={() => setFailed(true)} className={clsx("object-cover", className)} />
  );
}
