"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useSite } from "@/lib/site";
import { BANNER_TONES, bannerLive, type BannerConfig } from "@/lib/siteConfig";

const KEY = "wnp.banner.closed";

/** The admin's announcement, across the top of every page. Closing it hides this version until the text changes. */
export default function Banner({ signedIn }: { signedIn: boolean }) {
  const { banner } = useSite();
  // Shown after mount: whether it was closed lives in this browser, and the end time is checked on this clock.
  const [show, setShow] = useState(false);
  useEffect(() => {
    let closed: string | null = null;
    try { closed = localStorage.getItem(KEY); } catch { /* storage off */ }
    setShow(bannerLive(banner) && (banner.audience === "everyone" || signedIn) && closed !== banner.version);
  }, [banner, signedIn]);
  if (!show) return null;
  const close = () => {
    try { localStorage.setItem(KEY, banner.version); } catch { /* storage off */ }
    setShow(false);
  };
  return <BannerBar banner={banner} onClose={close} />;
}

/** The bar itself; also the admin page's preview. */
export function BannerBar({ banner, onClose }: { banner: BannerConfig; onClose?: () => void }) {
  const tone = BANNER_TONES[banner.tone];
  const external = banner.linkHref.startsWith("https://");
  const linkClass = "ml-2 whitespace-nowrap font-semibold underline underline-offset-2 hover:no-underline";
  return (
    <div role="region" aria-label="Announcement" className="relative z-40 animate-riseIn" style={{ background: tone.bg, color: tone.fg }}>
      <div className="mx-auto flex max-w-screen-xl items-start gap-3 px-4 py-2 text-sm md:items-center md:px-6">
        <p className="min-w-0 flex-1 leading-snug">
          {banner.text}
          {banner.linkHref && (external
            ? <a href={banner.linkHref} target="_blank" rel="noopener noreferrer nofollow" className={linkClass}>{banner.linkLabel || "Read more"}</a>
            : <Link href={banner.linkHref} className={linkClass}>{banner.linkLabel || "Read more"}</Link>)}
        </p>
        {onClose && (
          <button onClick={onClose} aria-label="Close announcement" className="-mr-1 shrink-0 rounded p-1 opacity-80 hover:bg-white/15 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
