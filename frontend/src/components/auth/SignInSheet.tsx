"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import { useAuth } from "@/lib/officeStore";
import { LogoMark } from "@/components/ui/Logo";

type Mode = "signin" | "signup" | "reset";
type Step = "email" | "password" | "confirm";

const STEPS: Record<Mode, Step[]> = { signin: ["email", "password"], signup: ["email", "password", "confirm"], reset: ["email"] };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const HEAD: Record<Mode, [string, string]> = {
  signin: ["Pick up where you left off", "Your countries, places and alerts are waiting."],
  signup: ["Start your edition", "Free, with no ads. Choose your countries next."],
  reset: ["Get back in", "We'll email you a link to set a new password."],
};

const LABEL: Record<Step, string> = { email: "Your email", password: "Password", confirm: "Same password again" };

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

/**
 * The /signin form: a sheet of paper that asks one thing at a time. A coral rule along the top fills as you go,
 * and once you're in the logo's signal dot pings like an incident on the live map. `next` is where to go after.
 */
export default function SignInSheet({ initial = "signin", next, notice }: { initial?: Mode; next: string; notice?: string | null }) {
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>(initial);
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [sent, setSent] = useState<"confirm" | "reset" | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const steps = STEPS[mode];
  const current = steps[step];
  useEffect(() => { input.current?.focus(); }, [step, mode]);

  if (auth.loading) return <div className="ed-sheet mx-auto h-[440px] w-full max-w-[420px]" aria-busy="true" />;
  if (!auth.configured) return <p className="text-sm">Accounts aren&apos;t set up on this site yet.</p>;

  const busy = auth.signIn.isPending || auth.signUp.isPending || auth.reset.isPending || auth.google.isPending;
  const switchMode = (m: Mode) => { setMode(m); setStep(0); setError(null); setPassword(""); setConfirm(""); setSent(null); };
  const finish = () => { setDone(true); setTimeout(() => window.location.assign(next), 900); };
  const last = step === steps.length - 1;

  const advance = async () => {
    setError(null);
    if (current === "email") {
      if (!EMAIL.test(email.trim())) { setError("Enter a full email address, like name@example.com."); return; }
      if (mode !== "reset") { setStep(1); return; }
    }
    if (current === "password" && mode === "signup") {
      if (password.length < 8) { setError("Use at least 8 characters."); return; }
      setStep(2); return;
    }
    if (current === "confirm" && confirm !== password) { setError("The passwords don't match."); return; }
    try {
      if (mode === "reset") { await auth.reset.mutateAsync(email.trim()); setSent("reset"); }
      else if (mode === "signup") {
        const r = await auth.signUp.mutateAsync({ email: email.trim(), password });
        if (r.signedIn) finish(); else setSent("confirm");
      } else { await auth.signIn.mutateAsync({ email: email.trim(), password }); setPassword(""); finish(); }
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  };

  const [title, sub] = done
    ? ["Your edition is ready", "Opening your news…"]
    : sent ? ["Check your inbox", sent === "confirm" ? `Open the link we sent to ${email} to finish.` : `If ${email} has an account, a reset link is on its way.`]
      : HEAD[mode];
  const filled = done || sent ? steps.length : step;
  const action = busy
    ? (mode === "signin" ? "Signing in…" : mode === "signup" ? "Creating your account…" : "Sending…")
    : !last ? "Continue" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link";
  const value = { email, password, confirm }[current];
  const setValue = { email: setEmail, password: setPassword, confirm: setConfirm }[current];

  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="ed-sheet relative overflow-hidden px-7 pb-7 pt-10 sm:px-9">
        {/* Progress: one segment per question, filled in coral as each is answered. */}
        <div className="absolute inset-x-7 top-4 flex gap-1.5 sm:inset-x-9" aria-hidden>
          {steps.map((s, i) => (
            <span key={s} className="h-[3px] flex-1 overflow-hidden rounded-full bg-line">
              <span className="ed-fill block h-full bg-signal" style={{ width: i < filled ? "100%" : i === step && !sent && !done ? "18%" : "0%" }} />
            </span>
          ))}
        </div>

        <Mark ping={done} />

        <div aria-live="polite">
          <h2 key={title} className="ed-rise mt-5 font-display text-[1.9rem] font-semibold leading-[1.12] tracking-[-0.01em] text-ink">{title}</h2>
          <p className="mt-2 text-[0.92rem] leading-relaxed text-muted">{sub}</p>
        </div>

        {notice && !done && !sent && <p className="mt-4 border-l-2 border-signal pl-3 text-sm text-ink" role="status">{notice}</p>}

        {sent && (
          <div className="mt-7 flex items-center gap-3">
            <MailCheck className="h-5 w-5 text-signal" aria-hidden />
            <button type="button" className="text-sm font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-signal"
                    onClick={() => switchMode("signin")}>Back to sign in</button>
          </div>
        )}

        {!done && !sent && (
          <form noValidate className="mt-7" onSubmit={(e) => { e.preventDefault(); if (!busy) void advance(); }}>
            {/* Lets password managers pair the password with the email given on the step before. */}
            {current !== "email" && <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />}
            {current !== "email" && (
              <p className="mb-4 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-muted">{email}</span>
                <button type="button" onClick={() => { setStep(0); setError(null); }}
                        className="shrink-0 text-[13px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-signal">
                  Change
                </button>
              </p>
            )}

            <div key={`${mode}:${current}`} className="ed-rise">
              <div className="flex items-baseline justify-between">
                <label htmlFor={`auth-${current}`} className="text-[13px] font-medium text-muted">{LABEL[current]}</label>
                {mode === "signin" && current === "password" && (
                  <button type="button" onClick={() => switchMode("reset")} className="text-[13px] text-muted hover:text-ink">Forgot it?</button>
                )}
              </div>
              <div className="ed-line mt-1 flex items-center gap-2">
                <input ref={input} id={`auth-${current}`}
                       type={current === "email" ? "email" : show ? "text" : "password"}
                       autoComplete={current === "email" ? "email" : mode === "signin" ? "current-password" : "new-password"}
                       inputMode={current === "email" ? "email" : undefined} maxLength={current === "email" ? 254 : 200}
                       value={value} onChange={(e) => { setValue(e.target.value); setError(null); }}
                       aria-invalid={!!error} aria-describedby={error ? "auth-error" : mode === "signup" && current === "password" ? "auth-hint" : undefined}
                       placeholder={current === "email" ? "name@example.com" : ""}
                       className="h-12 min-w-0 flex-1 bg-transparent font-display text-[1.35rem] text-ink outline-none placeholder:text-faint" />
                {current !== "email" && (
                  <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}
                          className="rounded p-1.5 text-faint hover:text-ink">
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                )}
              </div>
              {mode === "signup" && current === "password" && !error && <p id="auth-hint" className="mt-2 text-[13px] text-faint">At least 8 characters.</p>}
              <p id="auth-error" role="alert" className="mt-2 min-h-[1.25rem] text-[13px] text-developing">{error}</p>
            </div>

            <button type="submit" disabled={busy} className="ed-button relative mt-3 h-12 w-full overflow-hidden rounded-xl text-[0.95rem] font-semibold">
              {action}
              {busy && <span className="ed-sweep absolute bottom-0 left-0 h-[3px] w-1/3 bg-signal" aria-hidden />}
            </button>

            {mode !== "reset" && auth.googleOn && (
              <>
                <div className="my-5 flex items-center gap-3 text-xs text-faint" aria-hidden><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
                <button type="button" disabled={busy}
                        onClick={() => { setError(null); auth.google.mutate(next, { onError: (e) => setError(e.message) }); }}
                        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-transparent text-sm font-medium text-ink transition-colors hover:bg-raised">
                  <GoogleMark /> Continue with Google
                </button>
              </>
            )}
          </form>
        )}
      </div>

      {!done && !sent && (
        <p className="mt-6 text-center text-sm text-muted">
          {mode === "signin" && <>New to Newsora? <button type="button" onClick={() => switchMode("signup")} className="font-medium text-ink underline decoration-signal/60 underline-offset-4">Create an account</button></>}
          {mode === "signup" && <>Already have an account? <button type="button" onClick={() => switchMode("signin")} className="font-medium text-ink underline decoration-signal/60 underline-offset-4">Sign in</button></>}
          {mode === "reset" && <>Remembered it? <button type="button" onClick={() => switchMode("signin")} className="font-medium text-ink underline decoration-signal/60 underline-offset-4">Back to sign in</button></>}
        </p>
      )}
    </div>
  );
}
