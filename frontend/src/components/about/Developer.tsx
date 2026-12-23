import { BUILD_LOG, MAKER } from "@/content/about";
import { LogoMark } from "@/components/ui/Logo";
import { KINDS } from "@/components/dashboard/kinds";

const TOOLKIT: { name: string; does: string }[] = [
  { name: "Next.js and React", does: "the web app and its server" },
  { name: "Supabase", does: "sign-in and the database" },
  { name: "Vercel", does: "hosting, and the schedule that fetches fresh news" },
  { name: "MapLibre and OpenFreeMap", does: "the maps, from open map data" },
  { name: "Public feeds", does: "publishers' RSS and official incident data" },
];

const PRINCIPLES: { title: string; text: string }[] = [
  { title: "Free to read", text: "No paywall and no paid data. Everything Newsora uses is free and openly licensed." },
  { title: "No ads, no trackers", text: "Nothing on the page follows you around the web." },
  { title: "Publishers first", text: "Headlines and short excerpts only, always linked to the original reporting." },
  { title: "Honest about what's known", text: "Police calls are labelled as first, unconfirmed reports, and every story shows who reported it and when." },
];

const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Bars from the letters of the name: decoration only, like the code on a press pass. */
function Barcode({ text }: { text: string }) {
  let x = 0;
  const bars = [...text.toUpperCase().replace(/\s/g, "")].flatMap((ch) => {
    const c = ch.charCodeAt(0);
    return [1 + (c % 3), 1 + ((c >> 2) % 2), 1 + ((c >> 1) % 3)];
  }).map((w, i) => { const b = { x, w, on: i % 2 === 0 }; x += w + 1; return b; });
  return (
    <svg viewBox={`0 0 ${x} 20`} preserveAspectRatio="none" className="h-8 w-full" aria-hidden>
      {bars.filter((b) => b.on).map((b, i) => <rect key={i} x={b.x} width={b.w} height="20" fill="currentColor" />)}
    </svg>
  );
}

function PressPass() {
  const since = BUILD_LOG[0] ? new Date(`${BUILD_LOG[0].date}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" }) : null;
  return (
    <div className="press-pass relative mx-auto w-full max-w-[300px]">
      {/* The lanyard slot. */}
      <span aria-hidden className="absolute left-1/2 top-3 z-10 h-2 w-14 -translate-x-1/2 rounded-full bg-bg/80 ring-1 ring-white/20" />
      <div className="about-night overflow-hidden rounded-2xl px-6 pb-5 pt-9 text-white shadow-xl">
        <div className="relative z-10 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-sm font-semibold"><LogoMark className="h-6 w-6 [&_g]:stroke-white" /> Newsora</span>
          <span className="rounded bg-brand px-2 py-0.5 text-[11px] font-bold tracking-wide">Press</span>
        </div>
        <div className="relative z-10 mt-6 flex h-24 w-24 items-center justify-center rounded-full bg-white/10 ring-2 ring-white/25">
          <span className="font-display text-4xl font-semibold">{MAKER.initials}</span>
          <span aria-hidden className="absolute -right-1 top-2 h-4 w-4 rounded-full border-2 border-[#1E242B] bg-brand" />
        </div>
        <p className="relative z-10 mt-4 font-display text-2xl font-semibold leading-tight">{MAKER.name}</p>
        <p className="relative z-10 text-sm text-white/70">Designer and developer</p>
        <dl className="relative z-10 mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
          <dt className="text-white/55">Beat</dt><dd>World news and live incidents</dd>
          {since && <><dt className="text-white/55">Since</dt><dd>{since}</dd></>}
          {MAKER.basedIn && <><dt className="text-white/55">Based in</dt><dd>{MAKER.basedIn}</dd></>}
        </dl>
        <div className="relative z-10 mt-5 flex gap-1" aria-hidden>
          {KINDS.map((k) => <span key={k.kind} className="h-1 flex-1 rounded-full" style={{ background: k.color }} />)}
        </div>
        <div className="relative z-10 mt-3 text-white/80"><Barcode text={MAKER.name} /></div>
      </div>
    </div>
  );
}

export default function Developer() {
  return (
    <div className="space-y-16">
      <section className="grid items-center gap-10 md:grid-cols-[300px_minmax(0,1fr)]" aria-labelledby="dev-title">
        <PressPass />
        <div>
          <h2 id="dev-title" className="headline text-3xl md:text-4xl">Made by {MAKER.name}</h2>
          <p className="mt-3 text-[1.02rem] leading-relaxed text-muted">
            Newsora is an independent project, designed and built by {MAKER.name}. It brings two things into one place: what the world&apos;s
            most trusted publishers are reporting, and what&apos;s happening on the ground near you, from the agencies that respond to it.
          </p>
          {MAKER.note && <p className="mt-3 text-[1.02rem] leading-relaxed text-ink">{MAKER.note}</p>}
          {MAKER.links.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2">
              {MAKER.links.map((l) => (
                <li key={l.href}><a className="btn h-10" href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a></li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="log-title" className="mx-auto max-w-3xl">
        <h2 id="log-title" className="headline text-3xl">The build log</h2>
        <p className="mt-2 text-[0.95rem] text-muted">How Newsora came together, from the project&apos;s own history.</p>
        <ol className="mt-6 border-l-2 border-line">
          {BUILD_LOG.map((m, i) => (
            <li key={m.date + m.title} className="relative pb-7 pl-6 last:pb-0">
              <span aria-hidden className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full ring-4 ring-bg"
                    style={{ background: KINDS[i % KINDS.length].color }} />
              <time dateTime={m.date} className="text-xs font-medium text-faint">{day(m.date)}</time>
              <h3 className="mt-0.5 font-semibold text-ink">{m.title}</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{m.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="kit-title" className="mx-auto max-w-3xl">
        <h2 id="kit-title" className="headline text-3xl">What it&apos;s made with</h2>
        <ul className="mt-5 grid gap-2 sm:grid-cols-2">
          {TOOLKIT.map((t) => (
            <li key={t.name} className="rounded-xl border border-line bg-surface px-4 py-3">
              <span className="block text-sm font-semibold text-ink">{t.name}</span>
              <span className="block text-sm text-muted">{t.does}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="rules-title" className="mx-auto max-w-3xl">
        <h2 id="rules-title" className="headline text-3xl">House rules</h2>
        <ul className="mt-5 space-y-4">
          {PRINCIPLES.map((p, i) => (
            <li key={p.title} className="border-l-[3px] pl-4" style={{ borderColor: KINDS[i % KINDS.length].color }}>
              <h3 className="font-semibold text-ink">{p.title}</h3>
              <p className="text-sm leading-relaxed text-muted">{p.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
