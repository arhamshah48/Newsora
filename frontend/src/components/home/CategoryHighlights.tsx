import Link from "next/link";
import type { Article } from "@/lib/types";
import { HOME_SECTION_TITLES } from "@/lib/taxonomy";
import SafeImage from "@/components/ui/SafeImage";
import TimeAgo from "@/components/ui/TimeAgo";
import { CoverageBadge } from "@/components/ui/Badges";

/** Category highlight blocks on the home page; sections with no recent articles are omitted. */
export default function CategoryHighlights({ highlights, order }: { highlights: Record<string, Article[]>; order?: string[] }) {
  const keys = (order ?? Object.keys(HOME_SECTION_TITLES)).filter((k) => (highlights[k]?.length ?? 0) > 0);
  if (keys.length === 0) return null;
  return (
    <section aria-label="Category highlights" className="grid gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
      {keys.map((slug, i) => {
        const [lead, ...rest] = highlights[slug];
        return (
          <div key={slug} className="rise" style={{ "--i": i } as React.CSSProperties}>
            <div className="mb-2 flex items-end justify-between border-b border-line pb-1.5">
              <h3 className="headline text-base">{HOME_SECTION_TITLES[slug] ?? slug}</h3>
              <Link href={`/category/${slug}`} className="tap text-xs font-medium text-accent hover:underline">View all →</Link>
            </div>
            <Link href={lead.storyId ? `/story/${lead.storyId}` : `/article/${lead.id}`} className="group block">
              <span className="pic-lift mb-2 block overflow-hidden rounded-xl">
                <SafeImage src={lead.imageUrl} alt="" category={slug} label={lead.publisher}
                           className="aspect-[16/9] w-full transition-transform duration-700 group-hover:scale-[1.03]" />
              </span>
              <p className="font-display text-[17px] font-semibold leading-snug text-ink decoration-signal/60 underline-offset-4 group-hover:underline">{lead.title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-2xs text-faint">
                <span>{lead.publisher}</span><TimeAgo iso={lead.publishedAt} />
                {lead.coverage > 1 && <CoverageBadge count={lead.coverage} />}
              </p>
            </Link>
            <ul className="mt-2 divide-y divide-line">
              {rest.slice(0, 3).map((a) => (
                <li key={a.id} className="py-2">
                  <Link href={a.storyId ? `/story/${a.storyId}` : `/article/${a.id}`} className="link-quiet text-sm leading-snug">{a.title}</Link>
                  <p className="mt-0.5 text-2xs text-faint">{a.publisher} · <TimeAgo iso={a.publishedAt} /></p>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
