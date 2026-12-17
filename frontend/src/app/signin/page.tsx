import type { Metadata } from "next";
import PageHeader from "@/components/pages/PageHeader";
import { SignInPanel } from "@/components/auth/SignIn";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function SignInPage() {
  return (
    <div className="max-w-xl">
      <PageHeader title="Sign in">Saved locations, location alerts and the daily briefing are available after you sign in.</PageHeader>
      <SignInPanel />
    </div>
  );
}
