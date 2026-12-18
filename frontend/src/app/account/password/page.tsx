import type { Metadata } from "next";
import PageHeader from "@/components/pages/PageHeader";
import NewPassword from "@/components/auth/NewPassword";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function NewPasswordPage() {
  return (
    <div className="max-w-xl">
      <PageHeader title="Choose a new password">You&apos;ll use it the next time you sign in with your email.</PageHeader>
      <NewPassword />
    </div>
  );
}
