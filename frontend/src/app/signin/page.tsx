import type { Metadata } from "next";
import Link from "next/link";
import { SignInPanel } from "@/components/auth/SignIn";
import LogoReveal from "@/components/brand/LogoReveal";
import { KINDS } from "@/components/dashboard/kinds";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

const POINTS = [
  { text: "News from the countries you choose, led by the sources people there read and trust most", color: KINDS[0].color },
  { text: "A live map of incidents near the places you save, with alerts on your phone", color: KINDS[2].color },
  { text: "A daily briefing for your locations, ready to send", color: KINDS[1].color },
];

function Points({ dark }: { dark?: boolean }) {
  return (
    <ul className="space-y-3">
      {POINTS.map((p) => (
        <li key={p.text} className={dark ? "flex gap-3 text-[0.95rem] text-[#C9C3BA]" : "flex gap-3 text-[0.95rem] text-ink"}>
          <span className="mt-2 h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden />{p.text}
        </li>
      ))}
    </ul>
  );
}

/*
 * Split screen. Left (top on phones): the night panel where the logo reveal plays once, then the promise
 * fades in beneath it. Right: the form, alone, with About and the publisher note at its edges.
 */
export default function SignInPage() {
  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="signin-night relative flex flex-col justify-center px-6 pb-10 pt-6 text-[#E9E4DA] lg:px-14 lg:py-12" aria-label={BRAND.name}>
        <Link href="/about" className="absolute right-4 top-4 rounded-md px-3 py-1.5 text-sm text-[#C9C3BA] hover:text-white lg:hidden">About</Link>
        <div className="mx-auto w-full max-w-[560px]">
          <h1 className="sr-only">Sign in to {BRAND.name}</h1>
          <LogoReveal className="aspect-[16/9] w-full" />
          <div className="reveal-after -mt-2 lg:-mt-4">
            <p className="text-center font-display text-[1.35rem] leading-snug md:text-[1.6rem]">
              The news where you are, ranked by the sources people there trust.
            </p>
            <div className="mx-auto mt-8 hidden max-w-md lg:block"><Points dark /></div>
          </div>
        </div>
      </section>

      <section className="flex flex-col bg-bg px-6 pb-6 lg:px-14 lg:pt-6">
        <nav aria-label="Site" className="hidden justify-end text-sm lg:flex">
          <Link href="/about" className="rounded-md px-3 py-1.5 text-muted transition-colors hover:bg-raised hover:text-ink">About {BRAND.name}</Link>
        </nav>
        <div className="flex flex-1 flex-col justify-center py-8">
          <div className="mx-auto w-full max-w-sm">
            <h2 className="headline text-[1.9rem] leading-tight">Welcome</h2>
            <p className="mt-1 mb-6 text-sm text-muted">Sign in or create a free account. No ads.</p>
            <SignInPanel />
          </div>
          <div className="mx-auto mt-10 w-full max-w-sm lg:hidden">
            <p className="mb-3 text-sm font-medium text-ink">One account gives you:</p>
            <Points />
          </div>
        </div>
        <p className="mx-auto max-w-sm text-center text-xs text-faint">
          {BRAND.name} shows headlines and short excerpts with links to the original publishers.
        </p>
      </section>
    </div>
  );
}
