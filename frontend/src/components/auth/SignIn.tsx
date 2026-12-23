"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Eye, EyeOff, Loader2, Lock, MailCheck } from "lucide-react";
import { useAuth } from "@/lib/officeStore";
import SignInSheet from "./SignInSheet";

type Mode = "signin" | "signup" | "reset";

const field = "h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none";

/** A same-site path from ?next=, or "/". */
function nextPath(): string {
  if (typeof window === "undefined") return "/";
  const n = new URLSearchParams(window.location.search).get("next") ?? "/";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : "/";
}

/** Google's "G" mark, as its sign-in branding asks. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * Sign in, create an account, or ask for a password reset. Calls onDone after a sign-in that needs no email step.
 */
export function AuthForm({ onDone, initial = "signin" }: { onDone?: () => void; initial?: Mode }) {
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>(initial);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [sentTo, setSentTo] = useState<{ kind: "confirm" | "reset"; email: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (auth.loading) return <div className="skeleton h-48 w-full max-w-sm" />;
  if (!auth.configured) return <p className="text-sm text-muted">Accounts aren&apos;t set up on this site yet.</p>;

  if (sentTo) {
    return (
      <div className="max-w-sm space-y-3" role="status">
        <MailCheck className="h-6 w-6 text-accent" aria-hidden />
        <p className="text-sm text-ink">
          {sentTo.kind === "confirm"
            ? <>We sent a confirmation link to <strong>{sentTo.email}</strong>. Open it to finish creating your account.</>
            : <>If <strong>{sentTo.email}</strong> has an account, a link to choose a new password is on its way.</>}
        </p>
        <p className="text-xs text-muted">Open the link in this browser. It can take a minute to arrive, so check your spam folder too.</p>
        <button className="btn" onClick={() => { setSentTo(null); setMode("signin"); setPassword(""); }}>Back to sign in</button>
      </div>
    );
  }

  const busy = auth.signIn.isPending || auth.signUp.isPending || auth.reset.isPending || auth.google.isPending;
  const submit = async () => {
    setError(null);
    try {
      if (mode === "reset") {
        await auth.reset.mutateAsync(email);
        setSentTo({ kind: "reset", email });
      } else if (mode === "signup") {
        if (password !== confirm) { setError("The passwords don't match."); return; }
        const r = await auth.signUp.mutateAsync({ email, password });
        if (r.signedIn) onDone?.(); else setSentTo({ kind: "confirm", email });
      } else {
        await auth.signIn.mutateAsync({ email, password });
        setPassword("");
        onDone?.();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  };

  return (
    <div className="w-full max-w-sm space-y-4">
      {mode !== "reset" && (
        <div className="grid grid-cols-2 rounded-md border border-line bg-surface p-0.5 text-sm" role="tablist" aria-label="Account">
          {(["signin", "signup"] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} type="button"
                    onClick={() => { setMode(m); setError(null); }}
                    className={clsx("h-8 rounded-[5px] font-medium transition-colors",
                      mode === m ? "bg-accent text-on-accent" : "text-muted hover:text-ink")}>
              {m === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>
      )}

      {mode !== "reset" && auth.googleOn && (
        <>
          <button type="button" className="btn h-10 w-full justify-center" disabled={busy}
                  onClick={() => { setError(null); auth.google.mutate(nextPath(), { onError: (e) => setError(e.message) }); }}>
            {auth.google.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleMark />} Continue with Google
          </button>
          <div className="flex items-center gap-3 text-xs text-faint" aria-hidden><span className="h-px flex-1 bg-line" />or with email<span className="h-px flex-1 bg-line" /></div>
        </>
      )}

      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!busy) void submit(); }}>
        {mode === "reset" && (
          <p className="text-sm text-muted">Enter the email you signed up with. We&apos;ll send a link to choose a new password.</p>
        )}
        <div>
          <label className="mb-1 block text-xs font-medium text-muted" htmlFor="auth-email">Email</label>
          <input id="auth-email" type="email" autoComplete="email" inputMode="email" required maxLength={254}
                 value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </div>
        {mode !== "reset" && (
          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <label className="block text-xs font-medium text-muted" htmlFor="auth-password">Password</label>
              {mode === "signin" && (
                <button type="button" className="tap text-xs text-accent hover:underline" onClick={() => { setMode("reset"); setError(null); }}>
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <input id="auth-password" type={show ? "text" : "password"} required maxLength={mode === "signup" ? 72 : 200}
                     minLength={mode === "signup" ? 8 : undefined}
                     autoComplete={mode === "signup" ? "new-password" : "current-password"}
                     value={password} onChange={(e) => setPassword(e.target.value)} className={clsx(field, "pr-10")}
                     aria-describedby={mode === "signup" ? "auth-password-hint" : undefined} />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}
                      className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-faint hover:text-ink">
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {mode === "signup" && <p id="auth-password-hint" className="mt-1 text-xs text-faint">At least 8 characters.</p>}
          </div>
        )}
        {mode === "signup" && (
          <div>
            <label className="mb-1 block text-xs font-medium text-muted" htmlFor="auth-confirm">Confirm password</label>
            <input id="auth-confirm" type={show ? "text" : "password"} required maxLength={72} autoComplete="new-password"
                   value={confirm} onChange={(e) => { setConfirm(e.target.value); setError(null); }} className={field}
                   aria-invalid={confirm.length > 0 && confirm !== password}
                   aria-describedby={confirm && confirm !== password ? "auth-confirm-hint" : undefined} />
            {confirm.length > 0 && confirm !== password && !error && (
              <p id="auth-confirm-hint" className="mt-1 text-xs text-developing">The passwords don&apos;t match yet.</p>
            )}
          </div>
        )}
        {error && <p className="text-sm text-developing" role="alert">{error}</p>}
        <button type="submit" className="btn-primary h-10 w-full justify-center" disabled={busy}>
          {busy && !auth.google.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
        </button>
        {mode === "reset" && (
          <button type="button" className="w-full text-center text-xs text-muted hover:text-ink" onClick={() => { setMode("signin"); setError(null); }}>
            Back to sign in
          </button>
        )}
      </form>
    </div>
  );
}

/** Shows children only to a signed-in user; everyone else gets the sign-in form in their place. */
export function RequireSignIn({ title, children }: { title: string; children: ReactNode }) {
  const { signedIn, loading } = useAuth();
  if (loading) return <div className="skeleton h-40 w-full" />;
  if (signedIn) return <>{children}</>;
  return (
    <div className="max-w-lg rounded-lg border border-line bg-surface p-6">
      <Lock className="h-5 w-5 text-accent" aria-hidden />
      <h2 className="mt-3 font-display text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-1 mb-4 text-sm text-muted">Sign in, or create a free account, to use this.</p>
      <AuthForm />
    </div>
  );
}

const NOTICES: Record<string, string> = {
  confirmed: "Your email is confirmed. Sign in to continue.",
  expired: "That link has expired or was already used. Ask for a new one below.",
  failed: "We couldn't finish signing you in. Try again.",
  unavailable: "Accounts aren't set up on this site yet.",
  closed: "New accounts are closed for now.",
};

/** The /signin page body: sign in, then go back to where the person came from (a same-site path only). */
export function SignInPanel() {
  const { signedIn, user, loading, logout } = useAuth();
  // Whether the person was already signed in when the page opened. Signing in here keeps the form on screen
  // so its "You're in" moment can play before it moves on.
  const [wasSignedIn, setWasSignedIn] = useState<boolean | null>(null);
  useEffect(() => { if (!loading && wasSignedIn === null) setWasSignedIn(signedIn); }, [loading, signedIn, wasSignedIn]);
  const [notice, setNotice] = useState<string | null>(null);
  const [initial, setInitial] = useState<Mode>("signin");
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setNotice(NOTICES[p.get("notice") ?? ""] ?? null);
    if (p.get("mode") === "signup") setInitial("signup");
  }, []);
  if (!loading && signedIn && wasSignedIn !== false) {
    return (
      <div className="ed-sheet mx-auto max-w-[420px] space-y-4 p-7 text-sm text-muted">
        <p>You&apos;re signed in{user?.email ? <> as <strong className="text-ink">{user.email}</strong></> : null}. Saved locations, alerts and the daily briefing are on.</p>
        <div className="flex gap-2">
          <Link href="/" className="ed-button inline-flex h-10 items-center rounded-xl px-4 font-semibold">Go to the live map</Link>
          <button className="h-10 rounded-xl border border-line px-4 text-ink hover:bg-raised" onClick={() => logout.mutate()}>Sign out</button>
        </div>
      </div>
    );
  }
  return <SignInSheet key={initial} initial={notice === NOTICES.expired ? "reset" : initial} next={nextPath()} notice={notice} />;
}
