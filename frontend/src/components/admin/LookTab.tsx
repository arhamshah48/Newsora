"use client";

import Select from "@/components/ui/Select";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Check, RotateCcw } from "lucide-react";
import { THEMES } from "@/lib/themes";
import { BANNER_TONES, type BannerConfig, type LookConfig, type SiteConfig } from "@/lib/siteConfig";
import { MAIN_NAV } from "@/components/layout/nav";
import { arrangeMenu } from "@/components/layout/useMainNav";
import { BannerBar } from "@/components/layout/Banner";
import { Switch } from "./SwitchBoard";
import { call } from "./shared";

const HIGHLIGHTS = ["#E65127", "#DC2626", "#DB2777", "#7C3AED", "#2563EB", "#0891B2", "#16A34A", "#D97706"];
const inputClass = "h-9 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none";

function useSave<T extends "look" | "banner">(key: T) {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (value: T extends "look" ? LookConfig : BannerConfig) => call("site", { method: "PUT", body: JSON.stringify({ key, value }) }),
    // Reload the frame so the admin sees the change on this page too.
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); router.refresh(); },
  });
}

/** The site's look (theme, highlight colour, menu) and its announcement banner, for everyone. */
export default function LookTab({ config }: { config: SiteConfig }) {
  return (
    <div className="space-y-8">
      <LookForm look={config.look} />
      <BannerForm banner={config.banner} />
    </div>
  );
}

function Card({ title, help, children, footer }: { title: string; help: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface">
      <header className="border-b border-line px-4 py-3">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="text-xs text-muted">{help}</p>
      </header>
      <div className="space-y-6 px-4 py-4">{children}</div>
      <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-4 py-3">{footer}</footer>
    </section>
  );
}

function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-medium text-ink">{label}</p>
      {help && <p className="text-xs text-muted">{help}</p>}
      <div className="mt-2">{children}</div>
    </div>
  );
}

function SaveBar({ dirty, pending, error, saved, onSave, onUndo }: {
  dirty: boolean; pending: boolean; error: Error | null; saved: boolean; onSave: () => void; onUndo: () => void;
}) {
  return <>
    {error && <p className="mr-auto text-sm text-developing" role="alert">{error.message}</p>}
    {!error && saved && !dirty && <p className="mr-auto inline-flex items-center gap-1 text-sm text-muted"><Check className="h-4 w-4" aria-hidden /> Saved. Everyone sees it within about 20 seconds.</p>}
    {dirty && <button className="btn" onClick={onUndo} disabled={pending}>Undo changes</button>}
    <button className="btn-primary" onClick={onSave} disabled={!dirty || pending}>{pending ? "Saving…" : "Save"}</button>
  </>;
}

/* ------------------------------------------------------------------ look */

function LookForm({ look }: { look: LookConfig }) {
  const [v, setV] = useState(look);
  const save = useSave("look");
  const menu = arrangeMenu(v.menu);
  const dirty = JSON.stringify(v) !== JSON.stringify(look);
  const setMenu = (items: { href: string; label: string }[]) => setV({ ...v, menu: items });
  const move = (i: number, d: -1 | 1) => {
    const next = menu.map(({ href, label }) => ({ href, label }));
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setMenu(next);
  };
  return (
    <Card title="Look" help="How the site looks for everyone."
          footer={<SaveBar dirty={dirty} pending={save.isPending} error={save.error} saved={save.isSuccess}
                           onSave={() => save.mutate({ ...v, menu: v.menu && menu.map((m) => ({ href: m.href, label: m.label.trim() || MAIN_NAV.find((x) => x.href === m.href)!.label })) })}
                           onUndo={() => { setV(look); save.reset(); }} />}>
      <Field label="Theme" help="The theme new readers see.">
        <div role="radiogroup" aria-label="Default theme" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {THEMES.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={v.theme === t.id} onClick={() => setV({ ...v, theme: t.id })}
                    className={clsx("flex items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors",
                      v.theme === t.id ? "border-accent bg-accent/5" : "border-line hover:border-faint")}>
              <span className="flex shrink-0 overflow-hidden rounded-sm border border-line" aria-hidden>
                {t.swatch.map((c, i) => <span key={i} className="h-6 w-3" style={{ background: i === 2 && v.highlight ? v.highlight : c }} />)}
              </span>
              <span className="min-w-0">
                <span className="block text-sm text-ink">{t.label}</span>
                <span className="block text-2xs text-faint">{t.hint}</span>
              </span>
            </button>
          ))}
        </div>
        <label className="mt-3 flex items-center justify-between gap-4 rounded-md border border-line px-3 py-2.5">
          <span>
            <span className="block text-sm text-ink">Use this theme for everyone</span>
            <span className="block text-xs text-muted">Readers can&apos;t pick their own theme while this is on.</span>
          </span>
          <Switch on={v.lockTheme} label="Use this theme for everyone" onChange={(lockTheme) => setV({ ...v, lockTheme })} />
        </label>
      </Field>

      <Field label="Highlight colour" help="The colour of the logo marker, the breaking strip, live markers and active tabs, in every theme.">
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Highlight colour" className="flex flex-wrap gap-1.5">
            {HIGHLIGHTS.map((c) => {
              const on = (v.highlight ?? "#E65127").toUpperCase() === c;
              return (
                <button key={c} type="button" role="radio" aria-checked={on} aria-label={c}
                        onClick={() => setV({ ...v, highlight: c === "#E65127" ? null : c })}
                        className={clsx("tap h-8 w-8 rounded-full border-2 transition-transform", on ? "scale-110 border-ink" : "border-transparent")}
                        style={{ background: c }} />
              );
            })}
          </div>
          <label className="ml-1 inline-flex items-center gap-2 text-sm text-muted">
            Other
            <input type="color" value={v.highlight ?? "#E65127"} onChange={(e) => setV({ ...v, highlight: e.target.value.toUpperCase() })}
                   className="h-8 w-10 cursor-pointer rounded border border-line bg-surface p-0.5" />
          </label>
          {v.highlight && (
            <button type="button" className="btn h-8 text-xs" onClick={() => setV({ ...v, highlight: null })}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Newsora coral
            </button>
          )}
        </div>
      </Field>

      <Field label="Main menu" help="Rename the main menu items and set their order. To hide one, switch its feature off.">
        <ol className="divide-y divide-line rounded-md border border-line">
          {menu.map((item, i) => {
            const base = MAIN_NAV.find((m) => m.href === item.href)!;
            const Icon = base.icon;
            return (
              <li key={item.href} className="flex items-center gap-2 px-3 py-2">
                <Icon className="h-4 w-4 shrink-0 text-faint" aria-hidden />
                <label className="min-w-0 flex-1">
                  <span className="sr-only">Name for {base.label}</span>
                  <input value={item.label} maxLength={30} placeholder={base.label}
                         onChange={(e) => setMenu(menu.map((m, j) => ({ href: m.href, label: j === i ? e.target.value : m.label })))}
                         className={inputClass} />
                </label>
                <span className="hidden w-24 truncate text-xs text-faint sm:block" title={item.href}>{item.href}</span>
                <button type="button" className="rounded p-1.5 text-muted hover:bg-raised hover:text-ink disabled:opacity-30" disabled={i === 0}
                        onClick={() => move(i, -1)} aria-label={`Move ${item.label} up`}><ArrowUp className="h-4 w-4" /></button>
                <button type="button" className="rounded p-1.5 text-muted hover:bg-raised hover:text-ink disabled:opacity-30" disabled={i === menu.length - 1}
                        onClick={() => move(i, 1)} aria-label={`Move ${item.label} down`}><ArrowDown className="h-4 w-4" /></button>
              </li>
            );
          })}
        </ol>
        {v.menu && (
          <button type="button" className="btn mt-2 text-xs" onClick={() => setV({ ...v, menu: null })}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Original names and order
          </button>
        )}
      </Field>
    </Card>
  );
}

/* ------------------------------------------------------------------ banner */

/** ISO time to the value a datetime-local input takes, in this browser's time zone. */
const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function BannerForm({ banner }: { banner: BannerConfig }) {
  const [v, setV] = useState(banner);
  const save = useSave("banner");
  const dirty = JSON.stringify(v) !== JSON.stringify(banner);
  const expired = v.endsAt && new Date(v.endsAt).getTime() < Date.now();
  return (
    <Card title="Announcement banner" help="A message across the top of every page. Readers can close it; a new message shows again."
          footer={<SaveBar dirty={dirty} pending={save.isPending} error={save.error} saved={save.isSuccess}
                           onSave={() => save.mutate({ ...v, active: v.active && !!v.text.trim() })} onUndo={() => { setV(banner); save.reset(); }} />}>
      <label className="flex items-center justify-between gap-4 rounded-md border border-line px-3 py-2.5">
        <span>
          <span className="block text-sm text-ink">Show the banner</span>
          <span className="block text-xs text-muted">{v.active ? (expired ? "On, but its end time has passed, so no one sees it." : "Readers see it after you save.") : "Hidden."}</span>
        </span>
        <Switch on={v.active} label="Show the banner" onChange={(active) => setV({ ...v, active })} />
      </label>

      <Field label="Message">
        <textarea value={v.text} maxLength={280} rows={2} onChange={(e) => setV({ ...v, text: e.target.value })}
                  placeholder="For example: Phone alerts are back on after this morning's outage."
                  className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
        <p className="text-right text-xs tabular-nums text-faint">{v.text.length} / 280</p>
      </Field>

      <Field label="Colour">
        <div role="radiogroup" aria-label="Banner colour" className="flex flex-wrap gap-2">
          {(Object.keys(BANNER_TONES) as BannerConfig["tone"][]).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={v.tone === t} onClick={() => setV({ ...v, tone: t })}
                    className={clsx("inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm", v.tone === t ? "border-accent text-ink" : "border-line text-muted")}>
              <span className="h-3 w-3 rounded-full" style={{ background: BANNER_TONES[t].bg }} aria-hidden />
              {BANNER_TONES[t].label}
            </button>
          ))}
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Link (optional)" help="A page here, like /briefing, or an https:// address.">
          <input value={v.linkHref} maxLength={300} onChange={(e) => setV({ ...v, linkHref: e.target.value.trim() })} placeholder="/briefing" className={inputClass} />
        </Field>
        <Field label="Link text" help="Shown after the message.">
          <input value={v.linkLabel} maxLength={40} onChange={(e) => setV({ ...v, linkLabel: e.target.value })} placeholder="Read more" className={inputClass} />
        </Field>
        <Field label="Who sees it">
          <Select value={v.audience} onChange={(a) => setV({ ...v, audience: a })} block label="Who sees it"
                  options={[{ value: "everyone" as BannerConfig["audience"], label: "Everyone, including the sign-in page" },
                            { value: "signed_in" as BannerConfig["audience"], label: "Only people who are signed in" }]} />
        </Field>
        <Field label="Hide it after (optional)" help="In your time zone. Leave empty to keep it up.">
          <div className="flex gap-2">
            <input type="datetime-local" value={toLocal(v.endsAt)} className={inputClass}
                   onChange={(e) => setV({ ...v, endsAt: e.target.value ? new Date(e.target.value).toISOString() : null })} />
            {v.endsAt && <button type="button" className="btn h-9" onClick={() => setV({ ...v, endsAt: null })}>Clear</button>}
          </div>
        </Field>
      </div>

      <Field label="Preview">
        {v.text.trim()
          ? <div className="overflow-hidden rounded-md border border-line"><BannerBar banner={v} onClose={() => undefined} /></div>
          : <p className="rounded-md border border-dashed border-line px-3 py-4 text-center text-sm text-muted">Write a message to see the banner.</p>}
      </Field>
    </Card>
  );
}
