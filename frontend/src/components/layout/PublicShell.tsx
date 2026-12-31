"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Byline, LogoMark, Wordmark } from "@/components/ui/Logo";
import { BRAND } from "@/lib/brand";

/**
 * The frame for signed-out visitors: only the sign-in page and About are open, so there is no app navigation.
 * The sign-in page brings its own full-screen layout (the logo reveal is its header), so it gets no frame.
 */
export default function PublicShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/signin") return <main id="main">{children}</main>;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="glass-bar sticky top-0 z-40 flex items-center justify-between gap-4 border-b px-4 py-3 md:px-8">
        <span className="inline-flex items-center gap-2 select-none">
          <LogoMark className="h-8 w-8" title={BRAND.name} />
          <span className="flex flex-col items-start gap-[5px]"><Wordmark className="h-[15px] w-auto" /><Byline /></span>
        </span>
        <nav aria-label="Site" className="flex items-center gap-1 text-sm">
          <Link href="/about" className="rounded-md px-3 py-1.5 text-muted transition-colors hover:bg-raised hover:text-ink">About</Link>
          <Link href="/signin" className="btn-primary">Sign in</Link>
        </nav>
      </header>
      <main id="main" className="flex-1 px-4 py-8 md:px-8">{children}</main>
      <footer className="border-t border-line px-4 py-4 text-xs text-faint md:px-8">
        {BRAND.name} shows headlines and short excerpts with links to the original publishers. Stories belong to their publishers.
      </footer>
    </div>
  );
}
