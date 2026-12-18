import type { Metadata } from "next";
import PageHeader from "@/components/pages/PageHeader";
import { SignInPanel } from "@/components/auth/SignIn";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function SignInPage() {
  return (
    <div className="max-w-xl">
      <PageHeader title="Sign in">A free account saves your locations, alerts you about incidents near them and builds your daily briefing.</PageHeader>
      <SignInPanel />
    </div>
  );
}
