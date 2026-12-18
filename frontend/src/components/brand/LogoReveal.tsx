"use client";

import { useEffect, useRef } from "react";
import clsx from "clsx";

/*
 * The animated logo reveal (globe draws, signals gather, "Newsora." slides in). Plays once, silently, and
 * stays on its last frame. The poster is that last frame, so reduced motion, a blocked autoplay or a slow
 * connection all land on the finished logo. The edges fade into the panel colour (#17171D, the video's own).
 */
export default function LogoReveal({ className }: { className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.play().catch(() => { /* autoplay refused: the poster already shows the finished logo */ });
  }, []);
  return (
    <div className={clsx("logo-reveal relative overflow-hidden", className)}>
      <video ref={ref} muted playsInline preload="auto" poster="/brand/newsora-reveal-poster.jpg"
             className="absolute inset-0 h-full w-full object-cover" aria-label="Newsora" role="img">
        <source src="/brand/newsora-reveal.webm" type="video/webm" />
        <source src="/brand/newsora-reveal.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
