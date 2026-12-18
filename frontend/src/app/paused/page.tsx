import type { Metadata } from "next";
import { PauseCircle } from "lucide-react";
import SignOutButton from "@/components/auth/SignOutButton";

export const metadata: Metadata = { title: "Account paused", robots: { index: false } };

/** Where a paused account lands. Everything else is refused until an admin turns the account back on. */
export default function PausedPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <PauseCircle className="mx-auto h-8 w-8 text-faint" aria-hidden />
      <h1 className="headline mt-4 text-2xl">Your account is paused</h1>
      <p className="mt-2 text-muted">The site&apos;s admin has paused this account, so news, the map and alerts aren&apos;t available. If you think this is a mistake, contact the person who invited you.</p>
      <div className="mt-6 flex justify-center"><SignOutButton /></div>
    </div>
  );
}
