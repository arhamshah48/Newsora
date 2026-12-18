import PageHeader from "@/components/pages/PageHeader";
import AboutLive from "@/components/pages/AboutLive";
import { MAKER, ROUTE } from "@/content/about";

export const metadata = { title: "About Newsora", description: `Newsora is an independent project by ${MAKER.name}: live news and Canadian incidents from the people who report them.` };

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const days = (n: number) => `${WORDS[n] ?? n} day${n === 1 ? "" : "s"}`;
const fmtDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });

export default function AboutPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="About Newsora">Live news and incidents, taken straight from the people who report them.</PageHeader>
      <AboutLive />

      <section className="mt-8 flex flex-col gap-5 rounded-lg border border-line bg-surface p-5 sm:flex-row sm:items-center" aria-labelledby="maker">
        <Monogram initials={MAKER.initials} />
        <div className="min-w-0">
          <h2 id="maker" className="headline text-xl">Made by {MAKER.name}</h2>
          <p className="mt-1 text-sm text-muted">
            Designed and built as an independent project{MAKER.basedIn ? <>, in {MAKER.basedIn}</> : null}. No ads, no trackers, no paid feeds.
          </p>
          {MAKER.note && <p className="mt-3 text-[0.95rem] leading-relaxed text-ink">{MAKER.note}</p>}
          {MAKER.links.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {MAKER.links.map((l) => (
                <li key={l.href}><a className="btn h-8 text-xs" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a></li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mt-12" aria-labelledby="route">
        <h2 id="route" className="headline text-2xl">The route so far</h2>
        <p className="mt-1 text-sm text-muted">
          From the first line of code to the site you&apos;re reading took {days(ROUTE.length)}. Each stop is one day&apos;s work.
        </p>
        <ol className="mt-6">
          {ROUTE.map((s, i) => {
            const last = i === ROUTE.length - 1;
            return (
              <li key={s.date} className="relative grid grid-cols-[28px_1fr] gap-x-4 pb-8 last:pb-0">
                {/* The route line runs from this stop to the next, like a driving route on the map. */}
                {!last && <span className="absolute left-[12px] top-4 bottom-0 w-1 rounded-full bg-accent/70" aria-hidden />}
                <span className="relative z-10 mt-0.5 flex h-7 w-7 items-center justify-center" aria-hidden>
                  <span className={last ? "h-5 w-5 rounded-full bg-accent ring-4 ring-accent/25 motion-safe:animate-pulse" : "h-4 w-4 rounded-full border-[3px] border-accent bg-surface"} />
                </span>
                <div>
                  <p className="text-xs font-medium text-muted"><time dateTime={s.date}>{fmtDate(s.date)}</time>{last ? " · today's stop" : ""}</p>
                  <h3 className="headline mt-0.5 text-lg">{s.title}</h3>
                  <ul className="mt-2 space-y-1 text-sm text-muted">
                    {s.items.map((t) => <li key={t} className="pl-3 [text-indent:-0.75rem]"><span className="text-accent" aria-hidden>– </span>{t}</li>)}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-14 space-y-6 text-[0.95rem] leading-relaxed text-muted">
        <h2 className="headline text-2xl">How it works</h2>
        <Section title="Where the news comes from">
          Newsora collects headlines and short descriptions from publishers&apos; official RSS feeds (for example BBC News, The Guardian,
          Al Jazeera, NPR, CBC, The Hindu, ABC Australia, CNBC and TechCrunch) and the GDELT news index. Every story links to the original
          publisher. We never copy full articles, so read the full reporting on the publisher&apos;s site.
        </Section>
        <Section title="The live incident map">
          Incidents come from official public feeds: Environment Canada weather alerts, BC Wildfire Service and Natural Resources Canada
          wildfire reports, DriveBC, road closures from the City of Toronto, Brampton, Cambridge and the Region of Waterloo, Toronto Police
          Service calls, Hydro-Québec outages, USGS earthquakes and GDACS disaster alerts. Each marker sits where the source puts it, and
          links back to that source. Driving times come from openrouteservice.
        </Section>
        <Section title="How stories are grouped">
          Articles that describe the same event are grouped into a single story. “Covered by N sources” counts the independent publishers in
          that group. A story is marked <strong className="text-breaking">Breaking</strong> only when several independent publishers report the
          same significant event within a few hours. <strong className="text-developing">Developing</strong> means new reports are still
          arriving.
        </Section>
        <Section title="Trending">
          Trending topics rise when more independent publishers report on them over the last few hours than over the previous day. We don&apos;t
          use social-media or search data.
        </Section>
        <Section title="Your account and privacy">
          You don&apos;t need an account to read the news or use the map. If you create one, we keep your email address, your saved locations
          and, if you turn on background alerts, your browser&apos;s alert subscription. Sign-in runs on Supabase, which also hosts our
          database. You can delete your account in Settings at any time, and everything saved with it goes too. There are no ads or trackers,
          and other preferences stay in your browser.
        </Section>
      </div>
    </div>
  );
}

/** Initials inside a ring with one orbiting dot, echoing the Newsora globe mark. */
function Monogram({ initials }: { initials: string }) {
  return (
    <div className="relative h-16 w-16 shrink-0" aria-hidden>
      <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full">
        <circle cx="32" cy="32" r="29" fill="none" stroke="rgb(var(--accent))" strokeOpacity="0.35" strokeWidth="2" />
        <ellipse cx="32" cy="32" rx="29" ry="11" fill="none" stroke="rgb(var(--accent))" strokeOpacity="0.6" strokeWidth="1.5" transform="rotate(-24 32 32)" />
        <circle cx="57" cy="20" r="3.5" fill="rgb(var(--brand))" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-lg font-semibold text-ink">{initials}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="headline mb-1 text-lg text-ink">{title}</h3>
      <p>{children}</p>
    </section>
  );
}
