"use client";

import Link from "next/link";
import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { api } from "@/lib/api";
import { CATEGORIES } from "@/lib/taxonomy";
import PageHeader from "@/components/pages/PageHeader";
import { ArticleList } from "@/components/news/StoryCards";
import { EmptyState, ErrorState, RowsSkeleton } from "@/components/ui/States";

export default function SearchPage() {
  return <Suspense fallback={<RowsSkeleton rows={6} />}><SearchInner /></Suspense>;
}

const FIELDS = ["q", "category", "country", "publisher", "from", "to", "sort"] as const;
type Filters = Record<(typeof FIELDS)[number], string>;

function SearchInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const current = Object.fromEntries(FIELDS.map((f) => [f, sp.get(f) ?? ""])) as Filters;
  const [form, setForm] = useState<Filters>(current);
  const formKey = FIELDS.map((f) => current[f]).join("|");
  const [lastKey, setLastKey] = useState(formKey);
  if (lastKey !== formKey) { setLastKey(formKey); setForm(current); }

  const { data: countries } = useQuery({ queryKey: ["countries"], queryFn: api.countries, staleTime: 3_600_000 });
  const { data: publishers } = useQuery({ queryKey: ["publishers"], queryFn: api.publishers, staleTime: 600_000 });
  const { data: trending } = useQuery({ queryKey: ["trending", 12], queryFn: () => api.trending(12) });

  const q = current.q.trim();
  const results = useInfiniteQuery({
    queryKey: ["search", formKey],
    queryFn: ({ pageParam }) => api.search({ ...current, q, page: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (l) => (l.hasMore ? l.page + 1 : undefined),
    enabled: q.length >= 2,
  });

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const u = new URLSearchParams();
    for (const f of FIELDS) if (form[f]) u.set(f, form[f].slice(0, 200));
    router.push(`/search?${u.toString()}`);
  };
  const set = (k: keyof Filters) => (e: { target: { value: string } }) => setForm((s) => ({ ...s, [k]: e.target.value }));
  const items = results.data?.pages.flatMap((p) => p.items) ?? [];
  const matched = results.data?.pages[0]?.matchedCountry;

  const suggestions = trending?.length ? trending.map((t) => t.topic) : ["Climate", "Elections", "Artificial intelligence", "Earthquake", "Interest rates", "Ransomware"];

  return (
    <div>
      <PageHeader title="Search">Search headlines, descriptions, topics, countries, companies, people and organizations.</PageHeader>
      <form onSubmit={submit} className="space-y-3" role="search">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search news</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
            <input value={form.q} onChange={set("q")} maxLength={200} autoFocus placeholder="e.g. central bank rates, Japan earthquake, OpenAI"
                   className="w-full rounded-md border border-line bg-surface py-2.5 pl-9 pr-3 text-ink placeholder:text-faint focus:border-accent focus:outline-none" />
          </label>
          <button className="btn-primary px-5" type="submit">Search</button>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
          <Select label="Category" value={form.category} onChange={set("category")}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </Select>
          <Select label="Country" value={form.country} onChange={set("country")}>
            <option value="">All countries</option>
            {countries?.map((c) => <option key={c.iso2} value={c.iso2}>{c.name}</option>)}
          </Select>
          <Select label="Publisher" value={form.publisher} onChange={set("publisher")}>
            <option value="">All publishers</option>
            {publishers?.map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
          <label className="text-2xs text-faint">From
            <input type="date" value={form.from} onChange={set("from")} className="mt-0.5 block w-full rounded border border-line bg-surface px-2 py-1.5 text-sm text-ink" />
          </label>
          <label className="text-2xs text-faint">To
            <input type="date" value={form.to} onChange={set("to")} className="mt-0.5 block w-full rounded border border-line bg-surface px-2 py-1.5 text-sm text-ink" />
          </label>
          <Select label="Sort by" value={form.sort || "relevance"} onChange={set("sort")}>
            <option value="relevance">Relevance</option>
            <option value="latest">Latest</option>
          </Select>
        </div>
      </form>

      <div className="mt-8">
        {q.length < 2 ? (
          <div>
            <p className="eyebrow mb-2">Suggested searches</p>
            <ul className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => <li key={s}><Link className="chip" href={`/search?q=${encodeURIComponent(s)}`}>{s}</Link></li>)}
            </ul>
          </div>
        ) : (
          <>
            {results.isLoading && <RowsSkeleton rows={6} />}
            {results.error && <ErrorState error={results.error} onRetry={() => results.refetch()} />}
            {results.data && (
              <p className="mb-2 text-sm text-muted">
                {items.length === 0 ? "No results" : `Showing ${items.length}${results.hasNextPage ? "+" : ""} results`} for “{q}”
                {matched && <> · includes stories about <Link className="text-accent hover:underline" href={`/country/${matched.toLowerCase()}`}>{matched}</Link></>}
              </p>
            )}
            {results.data && items.length === 0 && (
              <EmptyState title="No matching articles">Try fewer words, remove a filter, or widen the date range. Articles older than 7 days are archived.</EmptyState>
            )}
            <ArticleList articles={items} />
            {results.hasNextPage && <div className="mt-4 flex justify-center"><button className="btn" onClick={() => results.fetchNextPage()} disabled={results.isFetchingNextPage}>{results.isFetchingNextPage ? "Loading…" : "Load more"}</button></div>}
          </>
        )}
      </div>
    </div>
  );
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (e: { target: { value: string } }) => void; children: React.ReactNode }) {
  return (
    <label className="text-2xs text-faint">{label}
      <select value={value} onChange={onChange} className="mt-0.5 block w-full rounded border border-line bg-surface px-2 py-1.5 text-sm text-ink">{children}</select>
    </label>
  );
}
