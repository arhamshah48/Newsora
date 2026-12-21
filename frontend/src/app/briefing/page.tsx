import type { Metadata } from "next";
import Illustration from "@/components/ui/Illustration";
import BriefingComposer from "@/components/briefing/BriefingComposer";
import { RequireSignIn } from "@/components/auth/SignIn";

export const metadata: Metadata = { title: "Daily Briefing", robots: { index: false } };

export default function BriefingPage() {
  return (
    <div>
      <header className="hero-panel rise mb-6 flex items-center gap-6 overflow-hidden rounded-2xl border border-line px-5 py-6 md:px-8">
        <div className="min-w-0 flex-1">
          <h1 className="headline text-3xl md:text-4xl">Daily Briefing</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            A ready-to-send email for your locations: the weather, local news and anything disrupting the day.
            Check it, change anything you like, then copy it into your email.
          </p>
        </div>
        <Illustration kind="briefing" className="hidden w-40 shrink-0 md:block" />
      </header>
      <RequireSignIn title="Sign in to use the daily briefing">
        <BriefingComposer />
      </RequireSignIn>
    </div>
  );
}
