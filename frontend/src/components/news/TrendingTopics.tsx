import Link from "next/link";
import { TrendingUp } from "lucide-react";
import type { Topic } from "@/lib/types";
import { categoryName, catStyle } from "@/lib/taxonomy";

/** Topics ranked by how many independent publishers are reporting on them (not by popularity). */
export default function TrendingTopics({ topics, variant = "list" }: { topics: Topic[]; variant?: "list" | "chips" }) {
  if (topics.length === 0) {
    return <p className="text-sm text-muted">Not enough independent coverage yet to identify trending topics.</p>;
  }
  if (variant === "chips") {
    return (
      <div className="stagger flex flex-wrap gap-2">
        {topics.map((t) => (
          <Link key={t.topic} href={`/search?q=${encodeURIComponent(t.topic)}`} className="cat chip" style={catStyle(t.category)} title={`${t.publisherCount} publishers · ${t.articleCount} reports`}>
            <TrendingUp className="cat-text h-3 w-3" aria-hidden /> {t.topic}
          </Link>
        ))}
      </div>
    );
  }
  const top = Math.max(1, ...topics.map((t) => t.publisherCount));
  return (
    <ol className="stagger divide-y divide-line">
      {topics.map((t, i) => (
        <li key={t.topic} className="cat" style={catStyle(t.category)}>
          <Link href={`/search?q=${encodeURIComponent(t.topic)}`} className="group flex items-center gap-3 py-2.5">
            <span className={`w-5 text-right font-serif text-base font-semibold ${i < 3 ? "text-gradient" : "text-faint"}`}>{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-ink transition-colors group-hover:text-[color:var(--c)]">{t.topic}</span>
              <span className="block text-xs text-faint">
                {t.publisherCount} publishers · {t.articleCount} reports{t.category ? ` · ${categoryName(t.category)}` : ""}
              </span>
              {/* Bar length = share of the most-covered topic's publisher count. */}
              <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-raised">
                <span className="grow-x block h-full rounded-full" style={{ width: `${Math.round((t.publisherCount / top) * 100)}%`, background: "var(--c)", animationDelay: `${i * 60}ms` }} />
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
