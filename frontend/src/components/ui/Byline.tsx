"use client";

import Link from "next/link";
import clsx from "clsx";
import { MAKER } from "@/content/about";

/**
 * "By Arham Shah" under the wordmark; the name opens the developer half of the About page.
 * `tone="night"` is for the dark sign-in panel, whose colours don't follow the theme.
 */
export default function Byline({ className, tone = "theme" }: { className?: string; tone?: "theme" | "night" }) {
  return (
    <span className={clsx("block text-[10.5px] leading-none", tone === "night" ? "text-[#9C978F]" : "text-faint", className)}>
      By{" "}
      <Link href="/about#developer"
            onClick={(e) => {
              // Already on About: switch to the developer half without a page load.
              if (window.location.pathname === "/about") { e.preventDefault(); window.location.hash = "developer"; }
            }}
            className={clsx("tap font-medium underline-offset-2 hover:underline", tone === "night" ? "text-[#E9E4DA] hover:text-white" : "text-muted hover:text-accent")}>
        {MAKER.name}
      </Link>
    </span>
  );
}
