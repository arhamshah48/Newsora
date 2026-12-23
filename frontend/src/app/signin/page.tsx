import type { Metadata } from "next";
import Link from "next/link";
import { SignInPanel } from "@/components/auth/SignIn";
import LogoReveal from "@/components/brand/LogoReveal";
import { Byline } from "@/components/ui/Logo";
import WorldKey from "@/components/brand/WorldKey";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

/*
 * Split screen. Left (top on phones): the night panel with the logo, headline and description, plus the world map
 * of features on wide screens. Right: the form, with About and the publisher note at its edges; on phones the
 * features follow the form.
 */
export default function SignInPage() {
  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="signin-night relative flex flex-col justify-center px-6 pb-12 pt-8 text-[#E9E4DA] sm:px-10 lg:px-14 lg:py-10" aria-label={BRAND.name}>
        <Link href="/about" className="absolute right-4 top-4 rounded-md px-3 py-1.5 text-sm text-[#C9C3BA] hover:text-white lg:hidden">About</Link>
        <div className="mx-auto w-full max-w-[600px]">
          <LogoReveal className="mx-auto w-full max-w-[420px] py-4 lg:max-w-[330px] lg:py-0" />
          <Byline tone="night" className="reveal-after -mt-1 text-center text-xs lg:-mt-2" />
          <div className="reveal-after mt-8 text-center lg:mt-7">
            <h1 className="font-display text-[2.1rem] font-semibold leading-[1.1] tracking-tight text-white sm:text-[2.6rem] lg:text-[3rem]">
              Stay informed.<br />See the bigger picture.
            </h1>
            <p className="mx-auto mt-4 max-w-[30rem] text-base leading-relaxed text-[#C9C3BA] sm:text-[1.05rem]">
              {BRAND.description}
            </p>
          </div>
          <div className="mt-9 hidden lg:block"><WorldKey /></div>
          <p className="mt-7 hidden text-center text-sm text-[#9C978F] lg:block">{BRAND.tagline}</p>
        </div>
      </section>

      <section className="ed-page flex flex-col px-5 pb-6 lg:px-14 lg:pt-6">
        <nav aria-label="Site" className="hidden justify-end text-sm lg:flex">
          <Link href="/about" className="rounded-md px-3 py-1.5 text-muted transition-colors hover:text-ink">About {BRAND.name}</Link>
        </nav>
        <div className="flex flex-1 flex-col justify-center py-10">
          <SignInPanel />
          <div className="mx-auto mt-14 w-full max-w-xl lg:hidden">
            <WorldKey tone="light" />
            <p className="mt-10 text-center text-sm text-muted">{BRAND.tagline}</p>
          </div>
        </div>
        <p className="mx-auto max-w-sm text-center text-xs text-faint">
          {BRAND.name} shows headlines and short excerpts with links to the original publishers.
        </p>
      </section>
    </div>
  );
}
