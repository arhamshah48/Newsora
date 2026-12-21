"use client";

import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Lock, Mail, MailCheck } from "lucide-react";
import { useAuth } from "@/lib/officeStore";
import { GlobeMark } from "@/components/brand/GlobeLoader";

type Mode = "signin" | "signup" | "reset";
type Step = "email" | "password" | "confirm";

const STEPS: Record<Mode, Step[]> = { signin: ["email", "password"], signup: ["email", "password", "confirm"], reset: ["email"] };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BRAND_ORANGE = "#E65127";

const COPY: Record<Mode, [string, string]> = {
  signin: ["Welcome back", "Sign in to your news and alerts"],
  signup: ["Create account", "Free, no ads. Takes a minute"],
  reset: ["Reset password", "We'll email you a link"],
};

/** The dial: the Newsora globe in a raised ring, an orange arc that fills one step at a time, a tick when done. */
function Dial({ progress, state }: { progress: number; state: "idle" | "done" | "mail" }) {
  const r = 58, c = 2 * Math.PI * r;
  return (
    <div className="soft-raised relative mx-auto flex h-[150px] w-[150px] items-center justify-center rounded-full">
      <svg viewBox="0 0 140 140" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
        <circle cx="70" cy="70" r={r} fill="none" stroke={BRAND_ORANGE} strokeWidth={state === "done" ? 4 : 3} strokeLinecap="round"
                className="soft-arc" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0.04, progress)))} />
      </svg>
      <div className="soft-pressed flex h-[96px] w-[96px] items-center justify-center rounded-full">
        {state === "done"
          ? <Check key="done" className="soft-pop h-10 w-10" style={{ color: BRAND_ORANGE }} strokeWidth={2.5} aria-hidden />
          : state === "mail"
            ? <MailCheck key="mail" className="soft-pop h-9 w-9" style={{ color: BRAND_ORANGE }} aria-hidden />
            : <GlobeMark className="h-14 w-14 opacity-85" />}
      </div>
    </div>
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
 * The /signin form in the soft style: one question at a time (email, then password, then the password again
 * when joining), a dial that fills as you go, and a tick when you're in. `next` is where to go afterwards.
 */
export default function SoftAuth({ initial = "signin", next, notice }: { initial?: Mode; next: string; notice?: string | null }) {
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

  if (auth.loading) return <div className="soft-raised mx-auto h-[560px] w-full max-w-[370px] rounded-[44px]" aria-busy="true" />;
  if (!auth.configured) return <p className="text-sm">Accounts aren&apos;t set up on this site yet.</p>;

  const busy = auth.signIn.isPending || auth.signUp.isPending || auth.reset.isPending || auth.google.isPending;
  const switchMode = (m: Mode) => { setMode(m); setStep(0); setError(null); setPassword(""); setConfirm(""); setSent(null); };
  const finish = () => { setDone(true); setTimeout(() => window.location.assign(next), 750); };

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
    ? ["You're in", "Signed in securely"]
    : sent ? ["Check your email", sent === "confirm" ? `Open the link we sent to ${email} to finish.` : `If ${email} has an account, a reset link is on its way.`]
      : COPY[mode];
  const progress = done || sent ? 1 : (step + (current === "email" ? (EMAIL.test(email.trim()) ? 0.5 : 0.15) : (current === "password" ? Math.min(0.9, password.length / 10) : Math.min(0.9, confirm.length / 10)))) / steps.length;

  const field = {
    email: { label: "Email", icon: Mail, value: email, set: setEmail, type: "email", auto: "email", id: "auth-email" },
    password: { label: "Password", icon: Lock, value: password, set: setPassword, type: show ? "text" : "password", auto: mode === "signup" ? "new-password" : "current-password", id: "auth-password" },
    confirm: { label: "Password again", icon: Lock, value: confirm, set: setConfirm, type: show ? "text" : "password", auto: "new-password", id: "auth-confirm" },
  }[current];

  return (
    <div className="mx-auto w-full max-w-[370px]">
      <div className="soft-raised rounded-[44px] px-7 pb-8 pt-7">
        {mode !== "reset" && !done && !sent && (
          <div className="soft-pressed relative mx-auto grid w-[210px] grid-cols-2 rounded-full p-1 text-[13px] font-medium" role="tablist" aria-label="Account">
            <span aria-hidden className="soft-raised-sm absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-full transition-[left] duration-300"
                  style={{ left: mode === "signin" ? 4 : "calc(50%)" }} />
            {(["signin", "signup"] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
                      className={clsx("soft-btn relative z-10 h-8 rounded-full", mode === m ? "" : "soft-muted")}>
                {m === "signin" ? "Sign in" : "Join"}
              </button>
            ))}
          </div>
        )}

        <div className="mt-7"><Dial progress={progress} state={done ? "done" : sent ? "mail" : "idle"} /></div>

        <div className="mt-6 text-center" aria-live="polite">
          <h2 className="text-[1.65rem] font-bold tracking-[-0.02em]">{title}</h2>
          <p className="soft-muted mt-1 text-[13px] leading-snug">{sub}</p>
        </div>

        {notice && !done && !sent && <p className="mt-4 text-center text-[13px]" role="status">{notice}</p>}

        {!done && !sent && (
          <form noValidate className="mt-6" onSubmit={(e) => { e.preventDefault(); if (!busy) void advance(); }}>
            {/* Lets password managers pair the password with the email typed on the step before. */}
            {current !== "email" && <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />}
            {current !== "email" && (
              <button type="button" onClick={() => { setStep(0); setError(null); }}
                      className="soft-muted mb-2 flex max-w-full items-center gap-1 truncate px-2 text-[12px] hover:underline">
                <ArrowLeft className="h-3 w-3 shrink-0" aria-hidden /><span className="truncate">{email}</span>
              </button>
            )}
            <div key={`${mode}:${current}`} className="soft-step soft-pressed soft-field flex h-[58px] items-center gap-3 rounded-full pl-5 pr-2">
              <field.icon className="soft-muted h-4 w-4 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <label htmlFor={field.id} className="soft-muted block text-[10px] leading-none">{field.label}</label>
                <input ref={input} id={field.id} type={field.type} autoComplete={field.auto} value={field.value}
                       inputMode={current === "email" ? "email" : undefined} maxLength={current === "email" ? 254 : 200}
                       onChange={(e) => { field.set(e.target.value); setError(null); }}
                       aria-invalid={!!error} aria-describedby={error ? "auth-error" : undefined}
                       className="mt-1 w-full bg-transparent text-[15px] font-medium outline-none"
                       placeholder={current === "email" ? "name@example.com" : "••••••••"} />
              </div>
              {current !== "email" && (
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}
                        className="soft-btn soft-muted flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              )}
            </div>

            <p id="auth-error" role="alert" className="mt-2 min-h-[1.1rem] px-3 text-center text-[12px] text-[#D9480F]">{error}</p>

            <div className="mt-1 flex justify-center gap-1.5" aria-hidden>
              {steps.map((s, i) => (
                <span key={s} className={clsx("h-1.5 rounded-full transition-all", i === step ? "w-5" : "w-1.5")}
                      style={{ background: i <= step ? BRAND_ORANGE : "var(--soft-lo)" }} />
              ))}
            </div>

            <div className="relative mx-auto mt-6 h-[68px] w-[68px]">
              {busy && (
                <svg viewBox="0 0 80 80" className="soft-spin pointer-events-none absolute -inset-[6px] h-[80px] w-[80px]" aria-hidden>
                  <circle cx="40" cy="40" r="37" fill="none" stroke={BRAND_ORANGE} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="60 200" />
                </svg>
              )}
              <button type="submit" disabled={busy}
                      aria-label={current === "email" && mode !== "reset" ? "Next" : mode === "signin" ? "Sign in" : mode === "signup" ? (current === "confirm" ? "Create account" : "Next") : "Send reset link"}
                      className="soft-btn soft-raised flex h-full w-full items-center justify-center rounded-full disabled:opacity-80">
                <ArrowRight className="h-5 w-5" aria-hidden />
              </button>
            </div>
          </form>
        )}

        {sent && (
          <div className="mt-6 flex justify-center">
            <button type="button" className="soft-btn soft-raised-sm rounded-full px-5 py-2.5 text-[13px] font-medium" onClick={() => switchMode("signin")}>
              Back to sign in
            </button>
          </div>
        )}
      </div>

      {!done && !sent && (
        <div className="mt-7 space-y-4 text-center">
          {mode !== "reset" && auth.googleOn && (
            <button type="button" disabled={busy}
                    onClick={() => { setError(null); auth.google.mutate(next, { onError: (e) => setError(e.message) }); }}
                    className="soft-btn soft-raised-sm mx-auto flex h-11 items-center gap-2.5 rounded-full px-5 text-[13px] font-medium">
              <GoogleMark /> Continue with Google
            </button>
          )}
          {mode === "signin" && (
            <button type="button" className="soft-muted text-[12px] hover:underline" onClick={() => switchMode("reset")}>Forgot password?</button>
          )}
          {mode === "reset" && (
            <button type="button" className="soft-muted text-[12px] hover:underline" onClick={() => switchMode("signin")}>Back to sign in</button>
          )}
        </div>
      )}
    </div>
  );
}
