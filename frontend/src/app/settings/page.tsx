"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/storage";
import { CATEGORIES } from "@/lib/taxonomy";
import { flag, formatDateTime } from "@/lib/format";
import PageHeader from "@/components/pages/PageHeader";
import { SectionHeader } from "@/components/ui/States";
import Link from "next/link";
import { useAuth } from "@/lib/officeStore";
import { THEMES, normalizeTheme } from "@/lib/themes";

export default function SettingsPage() {
  const { prefs, update, reset } = usePrefs();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { data: countries } = useQuery({ queryKey: ["countries"], queryFn: api.countries, staleTime: 3_600_000 });
  const { data: publishers } = useQuery({ queryKey: ["publishers"], queryFn: api.publishers, staleTime: 600_000 });
  const { data: status } = useQuery({ queryKey: ["status"], queryFn: () => api.status() });
  const [countryPick, setCountryPick] = useState("");
  const auth = useAuth();
  if (!mounted) return null;

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const askNotifications = async (on: boolean) => {
    if (!on) return update({ notifications: false });
    if (!("Notification" in window)) return alert("This browser does not support notifications.");
    const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    update({ notifications: perm === "granted" });
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings">The preferences below are stored in this browser only.</PageHeader>
      <div className="space-y-10">
        {auth.configured && (
          <section>
            <SectionHeader title="Account" />
            <Row label={auth.signedIn ? (auth.user?.email ?? "Signed in") : "Not signed in"}
                 hint={auth.signedIn ? "Your saved locations, alerts and daily briefing follow you to any browser you sign in on." : "Create a free account for saved locations, location alerts and the daily briefing."}>
              {auth.signedIn
                ? <button className="btn shrink-0" onClick={() => auth.logout.mutate()}>Sign out</button>
                : <Link href="/signin?next=/settings" className="btn-primary shrink-0">Sign in</Link>}
            </Row>
            {auth.signedIn && (
              <>
                <Row label="Password" hint="Set or change the password you sign in with by email.">
                  <Link href="/account/password" className="btn shrink-0">Change password</Link>
                </Row>
                <DeleteAccount onDeleted={() => auth.refresh()} />
              </>
            )}
          </section>
        )}
        <section>
          <SectionHeader title="Appearance" />
          <Row label="Theme">
            <Segmented value={prefs.theme} options={THEMES.map((t) => [t.id, t.label] as [string, string])} onChange={(v) => update({ theme: normalizeTheme(v) })} />
          </Row>
          <Row label="Layout density" hint="Compact hides thumbnails and summaries in feeds.">
            <Segmented value={prefs.density} options={[["comfortable", "Comfortable"], ["compact", "Compact"]]} onChange={(v) => update({ density: v as "comfortable" | "compact" })} />
          </Row>
        </section>

        <section>
          <SectionHeader title="Preferred categories" eyebrow="Shown first on the home page" />
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button key={c.slug} onClick={() => update({ categories: toggle(prefs.categories, c.slug) })} aria-pressed={prefs.categories.includes(c.slug)}
                      className={clsx("chip", prefs.categories.includes(c.slug) && "border-accent bg-accent/15 text-accent")}>{c.name}</button>
            ))}
          </div>
        </section>

        <section>
          <SectionHeader title="Preferred countries" eyebrow="Quick links on the home page" />
          <div className="flex gap-2">
            <select value={countryPick} onChange={(e) => setCountryPick(e.target.value)} className="min-w-0 flex-1 rounded border border-line bg-surface px-2 py-1.5 text-sm text-ink" aria-label="Choose a country">
              <option value="">Choose a country…</option>
              {countries?.filter((c) => !prefs.countries.includes(c.iso2)).map((c) => <option key={c.iso2} value={c.iso2}>{c.name}</option>)}
            </select>
            <button className="btn shrink-0" disabled={!countryPick} onClick={() => { update({ countries: [...prefs.countries, countryPick] }); setCountryPick(""); }}>Add</button>
          </div>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {prefs.countries.map((c) => (
              <li key={c}><button className="chip" onClick={() => update({ countries: prefs.countries.filter((x) => x !== c) })} aria-label={`Remove ${c}`}>{flag(c)} {c} ×</button></li>
            ))}
          </ul>
        </section>

        <section>
          <SectionHeader title="Hidden publishers" eyebrow="Hide articles from these publishers in feeds" />
          <div className="flex flex-wrap gap-1.5">
            {(publishers ?? []).map((p) => (
              <button key={p} onClick={() => update({ publishers: toggle(prefs.publishers, p) })} aria-pressed={prefs.publishers.includes(p)}
                      className={clsx("chip", prefs.publishers.includes(p) && "border-breaking/60 text-breaking line-through")}>{p}</button>
            ))}
            {publishers?.length === 0 && <p className="text-sm text-muted">No publishers have been collected yet.</p>}
          </div>
        </section>

        <section>
          <SectionHeader title="Updates" />
          <Row label="Automatic updates" hint="Refresh the page content in the background when new stories are collected.">
            <Toggle checked={prefs.autoUpdate} onChange={(v) => update({ autoUpdate: v })} />
          </Row>
          <Row label="Breaking news notifications" hint="Show a browser notification when a new breaking story appears while Newsora is open.">
            <Toggle checked={prefs.notifications} onChange={askNotifications} />
          </Row>
        </section>

        {status && (
          <section>
            <SectionHeader title="Service status" />
            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-muted">Last successful update</dt><dd>{status.lastSuccessfulUpdate ? formatDateTime(status.lastSuccessfulUpdate) : "None yet"}</dd>
              <dt className="text-muted">News sources responding</dt><dd>{status.providersHealthy} of {status.providersTotal}</dd>
              <dt className="text-muted">Articles stored</dt><dd>{status.storedArticles.toLocaleString()}</dd>
              <dt className="text-muted">AI summaries</dt><dd>{status.aiEnabled ? `Enabled (${status.aiModel})` : "Disabled: showing publisher excerpts"}</dd>
            </dl>
          </section>
        )}

        <div className="border-t border-line pt-4">
          <button className="btn" onClick={() => { if (window.confirm("Reset all preferences?")) reset(); }}>Reset preferences</button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-3 last:border-0">
      <div><p className="text-sm text-ink">{label}</p>{hint && <p className="text-xs text-faint">{hint}</p>}</div>
      {children}
    </div>
  );
}

function Segmented({ value, options, onChange }: { value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div className="inline-flex rounded-md border border-line p-0.5" role="radiogroup">
      {options.map(([v, l]) => (
        <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)}
                className={clsx("rounded px-3 py-1 text-xs font-medium", value === v ? "bg-accent/15 text-accent" : "text-muted hover:text-ink")}>{l}</button>
      ))}
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
            className={clsx("relative h-6 w-11 shrink-0 rounded-full transition-colors", checked ? "bg-brand" : "bg-line")}>
      <span className={clsx("absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white transition-transform", checked ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}

/** Deletes the account and everything saved with it, after the person types DELETE. */
function DeleteAccount({ onDeleted }: { onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/auth/account", {
        method: "DELETE", credentials: "same-origin",
        headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ confirm: text }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error((body && typeof body.error === "string" && body.error) || "Couldn't delete the account");
      onDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete the account");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Row label="Delete account" hint="Removes your account, saved locations and alert subscriptions for good.">
      {!open ? (
        <button className="btn shrink-0 text-developing" onClick={() => setOpen(true)}>Delete account</button>
      ) : (
        <form className="flex shrink-0 flex-col items-end gap-1.5" onSubmit={(e) => { e.preventDefault(); if (text === "DELETE" && !busy) void run(); }}>
          <div className="flex gap-2">
            <input aria-label="Type DELETE to confirm" placeholder="Type DELETE" value={text} onChange={(e) => setText(e.target.value)} autoFocus
                   className="h-8 w-32 rounded-md border border-line bg-surface px-2 text-sm text-ink focus:border-accent/60 focus:outline-none" />
            <button type="submit" className="btn h-8 text-developing" disabled={text !== "DELETE" || busy}>Delete</button>
            <button type="button" className="btn h-8" onClick={() => { setOpen(false); setText(""); }}>Cancel</button>
          </div>
          {error && <p className="text-xs text-developing" role="alert">{error}</p>}
        </form>
      )}
    </Row>
  );
}
