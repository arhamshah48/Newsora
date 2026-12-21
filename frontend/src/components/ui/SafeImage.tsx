"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { safeHref } from "@/lib/format";
import Cover from "./Cover";

/**
 * Publisher images are loaded directly from the publisher (https only, no referrer) and fade in once loaded.
 * If an image fails or is missing, a made-here cover in the story's category colour is shown instead.
 * Images load lazily (only when scrolled near); pass `priority` for the one hero image at the top of a page.
 */
export default function SafeImage({ src, alt, className, priority = false, category, label }: {
  src: string | null | undefined; alt: string; className?: string; priority?: boolean;
  /** For the fallback cover. */
  category?: string | null; label?: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const url = safeHref(src);
  // An image that finished before hydration never fires onLoad.
  useEffect(() => { if (img.current?.complete && img.current.naturalWidth > 0) setLoaded(true); }, [url]);

  if (!url || failed || !url.startsWith("https://")) return <Cover category={category} label={label} className={className} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={img} src={url} alt={alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"}
         decoding="async" referrerPolicy="no-referrer"
         onLoad={() => setLoaded(true)} onError={() => setFailed(true)}
         className={clsx("img-fade bg-raised object-cover", loaded && "is-loaded", className)} />
  );
}
