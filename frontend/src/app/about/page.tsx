import PageHeader from "@/components/pages/PageHeader";

export const metadata = { title: "About & sources" };

export default function AboutPage() {
  return (
    <div className="prose-sm max-w-3xl space-y-6 text-[0.95rem] leading-relaxed text-muted">
      <PageHeader eyebrow="How it works" title="About WhatsNewPeeps">The world. What&apos;s new. All in one place.</PageHeader>
      <Section title="Where the news comes from">
        WhatsNewPeeps collects headlines and short descriptions from publishers&apos; official RSS feeds (for example BBC News, The Guardian,
        Al Jazeera, NPR, CBC, The Hindu, ABC Australia, CNBC and TechCrunch). It also uses the GDELT news index, NewsAPI when configured, and
        official hazard feeds from the U.S. Geological Survey (earthquakes) and GDACS (global disaster alerts). Every story links to the
        original publisher. We never copy full articles. Read the full reporting on the publisher&apos;s site.
      </Section>
      <Section title="How stories are grouped">
        Articles that describe the same event are grouped into a single story. “Covered by N sources” counts the independent publishers in
        that group. A story is marked <strong className="text-breaking">Breaking</strong> only when several independent publishers report the
        same significant event within a few hours. <strong className="text-developing">Developing</strong> means new reports are still
        arriving.
      </Section>
      <Section title="Summaries">
        When AI summaries are enabled, a language model writes a 2–4 sentence summary using only the headlines and descriptions of the
        grouped reports. Summaries that mention facts or numbers not found in the sources are rejected. Each summary is labelled “AI summary”.
        When no AI summary is available, we show the publisher&apos;s own description, labelled “Publisher excerpt”. AI summaries can still be
        wrong, so check the original reporting before relying on a detail.
      </Section>
      <Section title="The map">
        Country shading shows how much news mentions each country. Earthquake and disaster markers from USGS and GDACS use their official
        coordinates. All other markers are placed at country level, because news reports rarely give a precise location, and we don&apos;t
        guess one.
      </Section>
      <Section title="Trending">
        Trending topics rise when more independent publishers report on them over the last few hours than over the previous day. We don&apos;t
        use social-media or search data.
      </Section>
      <Section title="Privacy">
        There are no accounts, logins or trackers. Saved stories and preferences live only in your browser&apos;s local storage.
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="headline mb-1 text-lg text-ink">{title}</h2>
      <p>{children}</p>
    </section>
  );
}
