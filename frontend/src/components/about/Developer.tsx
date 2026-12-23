import { EDUCATION, EXPERIENCE, MAKER, PROJECTS, SKILLS } from "@/content/about";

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

function Heading({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="headline text-3xl">{children}</h2>;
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
              {MAKER.links.map((l) => (
                <li key={l.href}><a className="btn h-10" href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a></li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="exp-title" className="mx-auto max-w-3xl">
        <Heading id="exp-title">Experience</Heading>
        <ol className="mt-6 border-l-2 border-line">
          {EXPERIENCE.map((r, i) => (
            <li key={r.org + r.from} className="relative pb-8 pl-6 last:pb-0">
              <span aria-hidden className={i === 0 ? "absolute -left-[7px] top-1.5 h-3 w-3 rounded-full bg-brand ring-4 ring-bg" : "absolute -left-[6px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-line bg-bg"} />
              <p className="text-xs font-medium text-faint">{r.from} to {r.to}</p>
              <h3 className="mt-0.5 font-semibold leading-snug text-ink">{r.title}</h3>
              <p className="text-sm text-muted">{r.org}, {r.place}</p>
              <ul className="mt-2 space-y-1.5">
                {r.points.map((p) => <li key={p} className="text-sm leading-relaxed text-muted">{p}</li>)}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="proj-title" className="mx-auto max-w-3xl">
        <Heading id="proj-title">Training and projects</Heading>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2">
          {PROJECTS.map((p) => (
            <li key={p.title} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs text-faint">{p.where}, {p.when}</p>
              <h3 className="mt-1 font-semibold text-ink">{p.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{p.text}</p>
              <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Tools">
                {p.tools.map((t) => <li key={t} className="rounded-md bg-raised px-2 py-0.5 text-xs text-muted">{t}</li>)}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="skills-title" className="mx-auto max-w-3xl">
        <Heading id="skills-title">Skills</Heading>
        <dl className="mt-5 space-y-5">
          {SKILLS.map((s) => (
            <div key={s.group}>
              <dt className="text-sm font-semibold text-ink">{s.group}</dt>
              <dd className="mt-2 flex flex-wrap gap-1.5">
                {s.items.map((it) => <span key={it} className="rounded-full border border-line px-3 py-1 text-sm text-muted">{it}</span>)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="edu-title" className="mx-auto max-w-3xl">
        <Heading id="edu-title">Education</Heading>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {EDUCATION.map((e) => (
            <li key={e.award} className="flex flex-col gap-0.5 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
              <span>
                <span className="block font-semibold text-ink">{e.award}</span>
                <span className="block text-sm text-muted">{e.school}, {e.place}</span>
              </span>
              <span className="shrink-0 text-sm text-faint">{e.when}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
