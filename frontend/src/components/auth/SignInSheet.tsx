"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import { useAuth } from "@/lib/officeStore";
import { LogoMark } from "@/components/ui/Logo";
import JoinCountries from "./JoinCountries";

type Mode = "signin" | "signup" | "reset";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const HEAD: Record<Mode, [string, string]> = {
  signin: ["Welcome back", "Sign in to see your news, map and alerts."],
  signup: ["Join Newsora", "It's free. Pick the countries whose news you want."],
  reset: ["Forgot your password?", "Enter your email and we'll send you a link to set a new one."],
};

/** The Newsora mark, whose signal dot sends out map-style pings once you're in. */
function Mark({ ping }: { ping: boolean }) {
  return (
    <span className="relative inline-flex h-10 w-10 items-center justify-center" aria-hidden>
      {ping && (
        <>
          <span className="ed-ping absolute h-10 w-10 rounded-full border-2 border-signal" />
          <span className="ed-ping ed-ping-late absolute h-10 w-10 rounded-full border-2 border-signal" />
        </>
      )}
      <LogoMark className="h-10 w-10" />
    </span>
  );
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

/** The /signin form: email, password (and confirm when joining) on one screen. `next` is where to go after. */
export default function SignInSheet({ initial = "signin", next, notice }: { initial?: Mode; next: string; notice?: string | null }) {
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>(initial);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [sent, setSent] = useState<"confirm" | "reset" | null>(null);
  const [countries, setCountries] = useState<string[]>([]);
  const emailRef = useRef<HTMLInputElement>(null);
  useEffect(() => { emailRef.current?.focus(); }, [mode]);

  if (auth.loading) return <div className="ed-sheet mx-auto h-[440px] w-full max-w-[420px]" aria-busy="true" />;
  if (!auth.configured) return <p className="text-sm">Accounts aren&apos;t set up on this site yet.</p>;

  const busy = auth.signIn.isPending || auth.signUp.isPending || auth.reset.isPending || auth.google.isPending;
  const switchMode = (m: Mode) => { setMode(m); setError(null); setPassword(""); setConfirm(""); setSent(null); };
  const finish = () => { setDone(true); setTimeout(() => window.location.assign(next), 900); };

  const submit = async () => {
    setError(null);
    const addr = email.trim();
    if (!EMAIL.test(addr)) { setError("Enter a full email address, like name@example.com."); return; }
    if (mode !== "reset" && !password) { setError("Enter your password."); return; }
    if (mode === "signup" && password.length < 8) { setError("Use at least 8 characters for your password."); return; }
    if (mode === "signup" && confirm !== password) { setError("The passwords don't match."); return; }
    if (mode === "signup" && !countries.length) { setError("Choose at least one country to follow."); return; }
    try {
      if (mode === "reset") { await auth.reset.mutateAsync(addr); setSent("reset"); }
      else if (mode === "signup") {
        // Kept in this browser too, so the welcome page can start from them if the account needs an email link first.
        try { localStorage.setItem("wnp.pendingCountries", JSON.stringify(countries)); } catch { /* storage off */ }
        const r = await auth.signUp.mutateAsync({ email: addr, password, countries });
        if (r.signedIn) finish(); else setSent("confirm");
      } else { await auth.signIn.mutateAsync({ email: addr, password }); setPassword(""); finish(); }
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  };

  const [title, sub] = done
    ? ["You're in", "Taking you to your news…"]
    : sent ? ["Check your email", sent === "confirm" ? `Open the link we sent to ${email} to finish joining.` : `If ${email} has an account, a link is on its way.`]
      : HEAD[mode];
  const action = busy
    ? (mode === "signin" ? "Signing in…" : mode === "signup" ? "Joining…" : "Sending…")
    : mode === "signin" ? "Sign in" : mode === "signup" ? "Join" : "Email me a link";
  const field = "h-11 w-full rounded-lg border border-line bg-surface px-3 text-[15px] text-ink outline-none transition-colors placeholder:text-faint focus:border-signal focus:ring-2 focus:ring-signal/20";
  const describedBy = error ? "auth-error" : undefined;

  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="ed-sheet px-6 pb-7 pt-6 sm:px-8">
        {mode !== "reset" && !done && !sent && (
          <div role="tablist" aria-label="Sign in or join" className="mb-6 grid grid-cols-2 rounded-lg bg-raised p-1 text-sm font-medium">
            {(["signin", "signup"] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
                      className={clsx("h-9 rounded-md transition-colors", mode === m ? "bg-bg text-ink shadow-sm" : "text-muted hover:text-ink")}>
                {m === "signin" ? "Sign in" : "Join"}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-3">
          <Mark ping={done} />
          <div aria-live="polite" className="min-w-0">
            <h2 className="font-display text-[1.6rem] font-semibold leading-tight text-ink">{title}</h2>
          </div>
        </div>
        <p className="mt-2 text-[0.92rem] leading-relaxed text-muted">{sub}</p>

        {notice && !done && !sent && <p className="mt-4 rounded-lg bg-raised px-3 py-2 text-sm text-ink" role="status">{notice}</p>}

        {sent && (
          <div className="mt-6 flex items-center gap-3">
            <MailCheck className="h-5 w-5 text-signal" aria-hidden />
            <button type="button" className="text-sm font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-signal"
                    onClick={() => switchMode("signin")}>Back to sign in</button>
          </div>
        )}

        {!done && !sent && (
          <form noValidate className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) void submit(); }}>
            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-[13px] font-medium text-ink">Email</label>
              <input ref={emailRef} id="auth-email" type="email" autoComplete="email" inputMode="email" maxLength={254}
                     value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }}
                     aria-invalid={!!error} aria-describedby={describedBy} placeholder="name@example.com" className={field} />
            </div>

            {mode !== "reset" && (
              <div>
                <div className="mb-1.5 flex items-baseline justify-between">
                  <label htmlFor="auth-password" className="text-[13px] font-medium text-ink">Password</label>
                  {mode === "signin" && (
                    <button type="button" onClick={() => switchMode("reset")} className="text-[13px] text-muted hover:text-ink">Forgot it?</button>
                  )}
                </div>
                <div className="relative">
                  <input id="auth-password" type={show ? "text" : "password"} maxLength={200}
                         autoComplete={mode === "signin" ? "current-password" : "new-password"}
                         value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }}
                         aria-invalid={!!error} aria-describedby={mode === "signup" && !error ? "auth-hint" : describedBy}
                         className={clsx(field, "pr-10")} />
                  <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-faint hover:text-ink">
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === "signup" && <p id="auth-hint" className="mt-1.5 text-[12px] text-faint">At least 8 characters.</p>}
              </div>
            )}

            {mode === "signup" && (
              <div>
                <label htmlFor="auth-confirm" className="mb-1.5 block text-[13px] font-medium text-ink">Confirm password</label>
                <input id="auth-confirm" type={show ? "text" : "password"} autoComplete="new-password" maxLength={200}
                       value={confirm} onChange={(e) => { setConfirm(e.target.value); setError(null); }}
                       aria-invalid={!!error} aria-describedby={describedBy} className={field} />
              </div>
            )}

            {mode === "signup" && <JoinCountries value={countries} onChange={setCountries} />}

            {error && <p id="auth-error" role="alert" className="text-[13px] text-developing">{error}</p>}

            <button type="submit" disabled={busy} className="ed-button relative h-11 w-full overflow-hidden rounded-lg text-[0.95rem] font-semibold">
              {action}
              {busy && <span className="ed-sweep absolute bottom-0 left-0 h-[3px] w-1/3 bg-signal" aria-hidden />}
            </button>

            {mode !== "reset" && auth.googleOn && (
              <>
                <div className="flex items-center gap-3 text-xs text-faint" aria-hidden><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
                <button type="button" disabled={busy}
                        onClick={() => { setError(null); auth.google.mutate(next, { onError: (e) => setError(e.message) }); }}
                        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line bg-transparent text-sm font-medium text-ink transition-colors hover:bg-raised">
                  <GoogleMark /> Continue with Google
                </button>
              </>
            )}

            {mode === "reset" && (
              <p className="text-center text-sm text-muted">
                Remembered it? <button type="button" onClick={() => switchMode("signin")} className="font-medium text-ink underline decoration-signal/60 underline-offset-4">Back to sign in</button>
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
