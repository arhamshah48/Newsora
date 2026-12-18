import AboutHero from "@/components/about/AboutHero";
import Route from "@/components/about/Route";
import { KINDS } from "@/components/dashboard/kinds";
import { MAKER, ROUTE } from "@/content/about";
import { sql } from "@/server/db";
import { countryName } from "@/server/geo";
import { flag } from "@/lib/format";

export const metadata = { title: "About Newsora", description: `Newsora is an independent project by ${MAKER.name}: live news and incidents from the people who report them.` };
export const dynamic = "force-dynamic";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const days = (n: number) => `${WORDS[n] ?? n} day${n === 1 ? "" : "s"}`;

const REACH = "#E65127"; // brand coral
const TRUST = "#2563EB";

interface Rated { country: string; name: string; reach: number | null; trust: number | null; standing: number }

/** Each country's best-standing brands (Digital News Report 2025 figures stored with the sources). */
async function ratedSources(): Promise<Map<string, Rated[]>> {
  const out = new Map<string, Rated[]>();
  try {
    const rows = await sql()<Rated[]>`
      select country, name, max(reach)::int as reach, max(trust)::int as trust, max(standing) as standing
      from news_source where active and standing is not null group by country, name
      order by country, max(standing) desc`;
    for (const r of rows) {
      const l = out.get(r.country) ?? [];
      if (l.length < 4) l.push(r);
      out.set(r.country, l);
    }
  } catch (e) {
    console.warn("About: rated sources unavailable", e);
  }
  return out;
}

export default async function AboutPage() {
  const rated = await ratedSources();
  return (
    <div className="mx-auto max-w-5xl">
      <AboutHero />

      <div className="mx-auto max-w-3xl">
        <section className="mt-12 flex flex-col gap-5 sm:flex-row sm:items-center" aria-labelledby="maker">
          <Monogram initials={MAKER.initials} />
          <div className="min-w-0">
            <h2 id="maker" className="headline text-2xl">Made by {MAKER.name}</h2>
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

        <section className="mt-16" aria-labelledby="route">
          <h2 id="route" className="headline text-3xl">The route so far</h2>
          <p className="mt-1 text-sm text-muted">
            From the first line of code to the site you&apos;re reading took {days(ROUTE.length)}. Each stop is one day&apos;s work.
          </p>
          <Route stops={ROUTE} />
        </section>
      </div>

      {rated.size > 0 && (
        <section id="sources" className="mt-20 scroll-mt-20" aria-labelledby="sources-title">
          <div className="mx-auto max-w-3xl">
            <h2 id="sources-title" className="headline text-3xl">Whose news comes first</h2>
            <p className="mt-2 text-[0.95rem] leading-relaxed text-muted">
              In each country, sources are ranked by two things: how many people read them each week, and how many of the people who
              know them trust their news. Both figures come from the Reuters Institute Digital News Report 2025. A source&apos;s standing
              is measured against the best in its own country, so a country where trust runs high overall isn&apos;t favoured over another.
            </p>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-4 rounded-sm" style={{ background: REACH }} />Weekly reach, % of online news users</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-4 rounded-sm" style={{ background: TRUST }} />Trust, % of those who know the brand</span>
            </p>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...rated.entries()].map(([iso, list]) => (
              <li key={iso} className="rounded-xl border border-line bg-surface p-4">
                <h3 className="flex items-center gap-2 font-semibold text-ink"><span aria-hidden className="text-xl">{flag(iso)}</span>{countryName(iso) ?? iso}</h3>
                <ol className="mt-3 space-y-3">
                  {list.map((r) => (
                    <li key={r.name}>
                      <p className="truncate text-sm text-ink">{r.name}</p>
                      <Bar value={r.reach} color={REACH} label="reach" />
                      <Bar value={r.trust} color={TRUST} label="trust" />
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mx-auto mt-20 max-w-3xl space-y-7 text-[0.95rem] leading-relaxed text-muted">
        <h2 className="headline text-3xl">How it works</h2>
        <Section title="Where the news comes from" color={KINDS[0].color}>
          Newsora collects headlines and short descriptions from publishers&apos; official RSS feeds: national broadcasters and papers in
          Canada, the United States, the UK, Ireland, India, Australia, Singapore, South Africa, Nigeria, Kenya and the Philippines, plus
          international outlets and the GDELT news index. Every story links to the original publisher. We never copy full articles.
        </Section>
        <Section title="The live incident map" color={KINDS[1].color}>
          Incidents come from official public feeds: Environment Canada weather alerts, BC Wildfire Service and Natural Resources Canada
          wildfire reports, DriveBC, road closures from the City of Toronto, Brampton, Cambridge and the Region of Waterloo, Toronto Police
          Service calls, Hydro-Québec outages, USGS earthquakes and GDACS disaster alerts. Outside Canada the map shows earthquakes and
          disaster alerts. Driving times come from openrouteservice.
        </Section>
        <Section title="How stories are grouped" color={KINDS[2].color}>
          Articles that describe the same event are grouped into a single story. “Covered by N sources” counts the independent publishers in
          that group. A story is marked <strong className="text-breaking">Breaking</strong> only when several independent publishers report the
          same significant event within a few hours. <strong className="text-developing">Developing</strong> means new reports are still
          arriving.
        </Section>
        <Section title="Trending" color={KINDS[3].color}>
          Topics rise when more independent publishers report on them over the last few hours than over the previous day. We don&apos;t use
          social-media or search data.
        </Section>
        <Section title="Your account and privacy" color={KINDS[5].color}>
          Reading Newsora needs a free account. We keep your email address, the countries you follow, your saved locations and, if you turn
          on background alerts, your browser&apos;s alert subscription. Sign-in runs on Supabase, which also hosts our database. You can
          delete your account in Settings at any time, and everything saved with it goes too. To keep the service running safely, the site&apos;s
          admin can see an activity log for each account (sign-ins, pages opened and changes to settings, kept for 90 days) and can switch
          features on or off. There are no ads or trackers, and other preferences stay in your browser.
        </Section>
      </div>
    </div>
  );
}

function Bar({ value, color, label }: { value: number | null; color: string; label: string }) {
  return (
    <div className="mt-1 flex items-center gap-2" title={value == null ? `No ${label} figure` : `${label}: ${value}%`}>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
        {value != null && <span className="block h-full rounded-full" style={{ width: `${value}%`, background: color }} />}
      </span>
      <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-faint">{value == null ? `no ${label}` : `${value}% ${label}`}</span>
    </div>
  );
}

/** Initials inside a ring with one orbiting dot, echoing the Newsora globe mark. */
function Monogram({ initials }: { initials: string }) {
  return (
    <div className="relative h-20 w-20 shrink-0" aria-hidden>
      <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full">
        <circle cx="32" cy="32" r="29" fill="none" stroke="rgb(var(--accent))" strokeOpacity="0.35" strokeWidth="2" />
        <ellipse cx="32" cy="32" rx="29" ry="11" fill="none" stroke="rgb(var(--accent))" strokeOpacity="0.6" strokeWidth="1.5" transform="rotate(-24 32 32)" />
        <circle cx="57" cy="20" r="3.5" fill="rgb(var(--brand))" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-xl font-semibold text-ink">{initials}</span>
    </div>
  );
}

function Section({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  return (
    <section className="border-l-[3px] pl-4" style={{ borderColor: color }}>
      <h3 className="headline mb-1 text-lg text-ink">{title}</h3>
      <p>{children}</p>
    </section>
  );
}
