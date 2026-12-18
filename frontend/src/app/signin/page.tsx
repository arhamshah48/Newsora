import type { Metadata } from "next";
import Link from "next/link";
import { SignInPanel } from "@/components/auth/SignIn";
import { KINDS } from "@/components/dashboard/kinds";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

const POINTS = [
  { text: "News from the countries you choose, led by the sources people there read and trust most", color: KINDS[0].color },
  { text: "A live map of incidents near the places you save, with alerts on your phone", color: KINDS[2].color },
  { text: "A daily briefing for your locations, ready to send", color: KINDS[1].color },
];

export default function SignInPage() {
  return (
    <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,420px)] md:gap-x-14 md:pt-6">
      <div className="md:col-start-1">
        <h1 className="headline text-[2.2rem] leading-[1.1] md:text-[2.8rem]">Sign in to Newsora</h1>
        <p className="mt-3 max-w-md text-muted">Free, with no ads.</p>
      </div>
      <div className="rounded-xl border border-line bg-surface p-5 md:col-start-2 md:row-span-2 md:row-start-1 md:p-6">
        <SignInPanel />
      </div>
      <div className="md:col-start-1">
        <p className="text-sm font-medium text-ink">One account gives you:</p>
        <ul className="mt-3 space-y-3">
          {POINTS.map((p) => (
            <li key={p.text} className="flex max-w-md gap-3 text-[0.95rem] text-ink">
              <span className="mt-2 h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden />{p.text}
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-muted">Curious who made it and how it works? <Link href="/about" className="text-accent underline-offset-2 hover:underline">Read about Newsora</Link>.</p>
      </div>
    </div>
  );
}
