import type { Metadata } from "next";
import Link from "next/link";
import { ToggleLeft } from "lucide-react";
import { FEATURES } from "@/lib/features";

export const metadata: Metadata = { title: "Not available", robots: { index: false } };

/** Where a page lands when its feature is switched off for this person. */
export default async function OffPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f: key } = await searchParams;
  const f = FEATURES.find((x) => x.key === key);
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <ToggleLeft className="mx-auto h-8 w-8 text-faint" aria-hidden />
      <h1 className="headline mt-4 text-2xl">{f ? `${f.label} is switched off` : "This page is switched off"}</h1>
      <p className="mt-2 text-muted">The site&apos;s admin has turned this off for your account. Other sections are still in the menu.</p>
      <div className="mt-6 flex justify-center gap-2">
        <Link href="/settings" className="btn">Settings</Link>
        <Link href="/about" className="btn">About Newsora</Link>
      </div>
    </div>
  );
}
