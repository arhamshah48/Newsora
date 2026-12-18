"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/officeStore";

/** Sets a new password for the signed-in account: after a reset link, or from Settings. */
export default function NewPassword() {
  const { signedIn, loading } = useAuth();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const save = useMutation({
    mutationFn: async (pw: string) => {
      const res = await fetch("/api/auth/password", {
        method: "POST", credentials: "same-origin",
        headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error((body && typeof body.error === "string" && body.error) || "Couldn't save the password");
    },
  });
  if (loading) return <div className="skeleton h-28 w-full max-w-sm" />;
  if (!signedIn) {
    return (
      <div className="space-y-3 text-sm text-muted">
        <p>This page works from the link in your reset email, or while you&apos;re signed in.</p>
        <Link href="/signin?notice=expired" className="btn-primary">Ask for a new link</Link>
      </div>
    );
  }
  if (save.isSuccess) {
    return (
      <div className="space-y-3 text-sm text-muted" role="status">
        <p className="flex items-center gap-2 text-ink"><CheckCircle2 className="h-4 w-4 text-accent" aria-hidden /> Password saved.</p>
        <Link href="/" className="btn-primary">Go to the live map</Link>
      </div>
    );
  }
  return (
    <form className="max-w-sm space-y-3" onSubmit={(e) => { e.preventDefault(); if (!save.isPending) save.mutate(password); }}>
      <label className="block text-xs font-medium text-muted" htmlFor="new-password">New password</label>
      <div className="relative">
        <input id="new-password" type={show ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={72} autoFocus
               value={password} onChange={(e) => setPassword(e.target.value)}
               className="h-10 w-full rounded-md border border-line bg-surface px-3 pr-10 text-sm text-ink focus:border-accent/60 focus:outline-none" />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-faint hover:text-ink">
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <p className="text-xs text-faint">At least 8 characters.</p>
      {save.error && <p className="text-sm text-developing" role="alert">{save.error.message}</p>}
      <button type="submit" className="btn-primary h-10 w-full justify-center" disabled={save.isPending}>
        {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Save password
      </button>
    </form>
  );
}
