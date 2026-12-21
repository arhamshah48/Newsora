"use client";

import Select, { type Option } from "@/components/ui/Select";

import Link from "next/link";
import { Suspense, useId, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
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
  const activeFilters = (["category", "country", "publisher", "from", "to"] as const).filter((k) => form[k]).length + (form.sort === "latest" ? 1 : 0);
  const [filtersOpen, setFiltersOpen] = useState(() => FIELDS.some((f) => f !== "q" && !!current[f]));
  const clearFilters = () => setForm((s) => ({ ...s, category: "", country: "", publisher: "", from: "", to: "", sort: "" }));
  const set = (k: keyof Filters) => (e: { target: { value: string } }) => setForm((s) => ({ ...s, [k]: e.target.value }));
  const items = results.data?.pages.flatMap((p) => p.items) ?? [];
  const matched = results.data?.pages[0]?.matchedCountry;

  const suggestions = trending?.length ? trending.map((t) => t.topic) : ["Climate", "Elections", "Artificial intelligence", "Earthquake", "Interest rates", "Ransomware"];

  return (
    <div>
      <PageHeader title="Search">Search headlines, descriptions, topics, countries, companies, people and organizations.</PageHeader>
      <form onSubmit={submit} className="space-y-3" role="search">
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search news</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
            <input value={form.q} onChange={set("q")} maxLength={200} autoFocus placeholder="Try “Ontario storm” or “interest rates”"
                   className="h-11 w-full min-w-0 rounded-md border border-line bg-surface pl-9 pr-3 text-ink placeholder:text-faint focus:border-accent focus:outline-none" />
          </label>
          <button className="btn-primary press h-11 shrink-0 px-5" type="submit">Search</button>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <button type="button" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen} aria-controls="search-filters"
                  className="btn press">
            <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters
            {activeFilters > 0 && <span key={activeFilters} className="rounded bg-brand px-1.5 text-2xs font-semibold text-white">{activeFilters}</span>}
            <ChevronDown className={`h-4 w-4 text-faint transition-transform duration-300 ${filtersOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {activeFilters > 0 && <button type="button" className="text-sm text-accent" onClick={clearFilters}>Clear</button>}
        </div>
        <div id="search-filters"
             className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out md:grid-rows-[1fr] md:opacity-100 ${filtersOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
          <div className={`min-h-0 overflow-hidden ${filtersOpen ? "" : "max-md:invisible"}`}>
            <div className="grid grid-cols-2 gap-x-3 gap-y-3 p-px pb-1 md:grid-cols-6">
              <Field label="Category" value={form.category} onChange={set("category")}
                     options={[{ value: "", label: "All categories" }, ...CATEGORIES.map((c) => ({ value: c.slug, label: c.name }))]} />
              <Field label="Country" value={form.country} onChange={set("country")} searchable
                     options={[{ value: "", label: "All countries" }, ...(countries ?? []).map((c) => ({ value: c.iso2, label: c.name ?? c.iso2 }))]} />
              <Field label="Publisher" value={form.publisher} onChange={set("publisher")} searchable
                     options={[{ value: "", label: "All publishers" }, ...(publishers ?? []).map((p) => ({ value: p, label: p }))]} />
              <Field label="Sort by" value={form.sort || "relevance"} onChange={set("sort")}
                     options={[{ value: "relevance", label: "Relevance" }, { value: "latest", label: "Latest" }]} />
              <label className="field-label">From
                <input type="date" value={form.from} max={form.to || undefined} onChange={set("from")} className="field" />
              </label>
              <label className="field-label">To
                <input type="date" value={form.to} min={form.from || undefined} onChange={set("to")} className="field" />
              </label>
            </div>
          </div>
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

function Field({ label, value, onChange, options, searchable }: {
  label: string; value: string; onChange: (e: { target: { value: string } }) => void; options: Option<string>[]; searchable?: boolean;
}) {
  const id = useId();
  return (
    <div className="field-label">
      <label htmlFor={id}>{label}</label>
      <Select id={id} value={value} onChange={(v) => onChange({ target: { value: v } })} options={options} searchable={searchable} block className="mt-1" />
    </div>
  );
}
