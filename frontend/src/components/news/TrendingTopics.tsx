import Link from "next/link";
import { TrendingUp } from "lucide-react";
import type { Topic } from "@/lib/types";
import { categoryName } from "@/lib/taxonomy";

/** Topics ranked by how many independent publishers are reporting on them (not by popularity). */
export default function TrendingTopics({ topics, variant = "list" }: { topics: Topic[]; variant?: "list" | "chips" }) {
  if (topics.length === 0) {
    return <p className="text-sm text-muted">Not enough independent coverage yet to identify trending topics.</p>;
  }
  if (variant === "chips") {
    return (
      <div className="flex flex-wrap gap-2">
        {topics.map((t) => (
          <Link key={t.topic} href={`/search?q=${encodeURIComponent(t.topic)}`} className="chip" title={`${t.publisherCount} publishers · ${t.articleCount} reports`}>
            <TrendingUp className="h-3 w-3" aria-hidden /> {t.topic}
          </Link>
        ))}
      </div>
    );
  }
  return (
    <ol className="divide-y divide-line">
      {topics.map((t, i) => (
        <li key={t.topic}>
          <Link href={`/search?q=${encodeURIComponent(t.topic)}`} className="group flex items-center gap-3 py-2.5">
            <span className="w-5 text-right font-serif text-sm text-faint">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-ink group-hover:text-accent">{t.topic}</span>
              <span className="block text-xs text-faint">
                {t.publisherCount} publishers · {t.articleCount} reports{t.category ? ` · ${categoryName(t.category)}` : ""}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
