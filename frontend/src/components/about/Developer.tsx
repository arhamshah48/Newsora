import { ArrowUpRight, Globe } from "lucide-react";
import { MAKER } from "@/content/about";

/** Bars from the letters of the name: decoration only, like the code on an access badge. */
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

/** An access badge on a lanyard: photo (or initials), name, role and focus areas. */
function Badge() {
  return (
    <div className="press-pass relative mx-auto w-full max-w-[290px]">
      <span aria-hidden className="absolute left-1/2 top-3 z-10 h-2 w-14 -translate-x-1/2 rounded-full bg-bg/80 ring-1 ring-white/20" />
      <div className="about-night overflow-hidden rounded-2xl px-6 pb-5 pt-9 text-white shadow-xl">
        <div className="relative z-10 flex items-center justify-between text-[11px]">
          <span className="font-semibold text-white/80">Access</span>
          <span className="inline-flex items-center gap-1.5 text-white/70">
            <span className="h-1.5 w-1.5 rounded-full bg-[#3DDC97]" aria-hidden /> Cleared
          </span>
        </div>
        <div className="relative z-10 mt-5 h-28 w-28 overflow-hidden rounded-2xl bg-white/10 ring-2 ring-white/25">
          {MAKER.photo ? (
            // The developer's own photo, served from /public: the hero image, so it loads first.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={MAKER.photo} alt={MAKER.name} width={112} height={112} loading="eager" fetchPriority="high" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center font-display text-4xl font-semibold" aria-hidden>{MAKER.initials}</span>
          )}
        </div>
        <p className="relative z-10 mt-4 font-display text-2xl font-semibold leading-tight">{MAKER.name}</p>
        <p className="relative z-10 text-sm text-white/70">{MAKER.headline}</p>
        <ul className="relative z-10 mt-4 flex flex-wrap gap-1.5">
          {MAKER.focus.map((f) => <li key={f} className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white/85">{f}</li>)}
        </ul>
        <div className="relative z-10 mt-5 text-white/80"><Barcode text={MAKER.name} /></div>
      </div>
    </div>
  );
}

export default function Developer() {
  return (
    <div className="space-y-16">
      <section className="grid items-center gap-10 md:grid-cols-[290px_minmax(0,1fr)]" aria-labelledby="dev-title">
        <Badge />
        <div>
          <h2 id="dev-title" className="headline text-4xl md:text-5xl">{MAKER.name}</h2>
          <p className="mt-2 text-[1.05rem] text-muted">
            {MAKER.headline}{MAKER.basedIn ? <> in {MAKER.basedIn}</> : null}
          </p>
          <p className="mt-5 max-w-2xl text-[1.02rem] leading-relaxed text-ink">{MAKER.intro}</p>
          {MAKER.links.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {[{ label: "Website", href: MAKER.website.href }, ...MAKER.links].map((l) => (
                <li key={l.href}><a className="btn h-10" href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a></li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="site-title" className="mx-auto max-w-3xl">
        <a href={MAKER.website.href} target="_blank" rel="noopener noreferrer"
           className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-accent/60 sm:p-6">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-white" aria-hidden>
            <Globe className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span id="site-title" className="headline block text-2xl text-ink group-hover:text-accent">More about Arham</span>
            <span className="mt-1 block text-sm leading-relaxed text-muted">Experience, projects and skills on his own website.</span>
            <span className="mt-2 block truncate text-sm font-medium text-accent">{MAKER.website.label}</span>
          </span>
          <ArrowUpRight className="h-5 w-5 shrink-0 text-faint transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
        </a>
      </section>
    </div>
  );
}
