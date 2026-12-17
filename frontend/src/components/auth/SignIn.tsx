"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, LogIn } from "lucide-react";
import { useAuth } from "@/lib/officeStore";

/** Password form for the site's admin account. Calls onDone after a successful sign-in. */
export function SignInForm({ onDone }: { onDone?: () => void }) {
  const { configured, loading, login } = useAuth();
  const [password, setPassword] = useState("");
  if (loading) return <div className="skeleton h-9 w-full max-w-sm" />;
  if (!configured) return <p className="text-sm text-muted">Sign-in isn&apos;t set up on this site.</p>;
  return (
    <form className="max-w-sm space-y-2"
          onSubmit={(e) => { e.preventDefault(); if (password) login.mutate(password, { onSuccess: () => { setPassword(""); onDone?.(); } }); }}>
      <label className="block text-xs font-medium text-muted" htmlFor="signin-password">Password</label>
      <div className="flex gap-2">
        <input id="signin-password" type="password" autoComplete="current-password" value={password} maxLength={200} autoFocus
               onChange={(e) => setPassword(e.target.value)}
               className="h-9 min-w-0 flex-1 rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-accent/60 focus:outline-none" />
        <button type="submit" className="btn-primary h-9 shrink-0" disabled={login.isPending || !password}>
          {login.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />} Sign in
        </button>
      </div>
      {login.error && <p className="text-xs text-developing" role="alert">{login.error.message}</p>}
    </form>
  );
}

/** Shows children only to a signed-in user; everyone else gets a sign-in prompt in their place. */
export function RequireSignIn({ title, children }: { title: string; children: ReactNode }) {
  const { admin, loading } = useAuth();
  if (loading) return <div className="skeleton h-40 w-full" />;
  if (admin) return <>{children}</>;
  return (
    <div className="max-w-lg rounded-lg border border-line bg-surface p-6">
      <Lock className="h-5 w-5 text-accent" aria-hidden />
      <h2 className="mt-3 font-display text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-1 mb-4 text-sm text-muted">This is available after you sign in.</p>
      <SignInForm />
    </div>
  );
}

/** The /signin page body: sign in, then go back to where the person came from (a same-site path only). */
export function SignInPanel() {
  const router = useRouter();
  const { admin, loading, logout } = useAuth();
  const next = () => {
    const n = new URLSearchParams(window.location.search).get("next") ?? "/";
    return n.startsWith("/") && !n.startsWith("//") ? n : "/";
  };
  if (!loading && admin) {
    return (
      <div className="space-y-3 text-sm text-muted">
        <p>You&apos;re signed in. Locations, alerts and the daily briefing are available.</p>
        <div className="flex gap-2">
          <Link href="/" className="btn-primary">Go to the live map</Link>
          <button className="btn" onClick={() => logout.mutate()}>Sign out</button>
        </div>
      </div>
    );
  }
  return <SignInForm onDone={() => router.push(next())} />;
}
