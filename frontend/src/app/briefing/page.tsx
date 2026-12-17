import type { Metadata } from "next";
import PageHeader from "@/components/pages/PageHeader";
import BriefingComposer from "@/components/briefing/BriefingComposer";
import { RequireSignIn } from "@/components/auth/SignIn";

export const metadata: Metadata = { title: "Daily Briefing", robots: { index: false } };

export default function BriefingPage() {
  return (
    <div>
      <PageHeader eyebrow="Weather · local news · disruptions" title="Daily Briefing">
        Today&apos;s email for your locations, drafted from Environment Canada, local publishers and live incident feeds.
        Edit anything, then copy it and paste it into your email.
      </PageHeader>
      <RequireSignIn title="Sign in to use the daily briefing">
        <BriefingComposer />
      </RequireSignIn>
    </div>
  );
}
