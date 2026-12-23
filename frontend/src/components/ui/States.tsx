import clsx from "clsx";
import { AlertTriangle, Inbox } from "lucide-react";
import type { ReactNode } from "react";

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton", className)} aria-hidden />;
}

export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="h-16 w-24 shrink-0" />
          <div className="flex-1 space-y-2"><Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-7/12" /><Skeleton className="h-3 w-1/3" /></div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, children, className }: { title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={clsx("rise flex flex-col items-center justify-center gap-2 rounded-xl border border-line bg-surface px-6 py-10 text-center", className)}>
      <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-raised"><Inbox className="h-5 w-5 text-muted" aria-hidden /></span>
      <p className="text-sm font-medium text-ink">{title}</p>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  const msg = error instanceof Error ? error.message : "Something went wrong";
  return (
    <div role="alert" className={clsx("flex flex-col items-center gap-2 rounded-md border border-line bg-surface px-6 py-8 text-center", className)}>
      <AlertTriangle className="h-5 w-5 text-developing" aria-hidden />
      <p className="text-sm text-ink">We couldn&apos;t load this right now.</p>
      <p className="text-xs text-muted">{msg}</p>
      {onRetry && <button className="btn mt-1" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function SectionHeader({ title, href, action, eyebrow }: { title: string; href?: string; action?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 border-b border-line pb-2">
      <div>
        {eyebrow && <p className="eyebrow mb-0.5">{eyebrow}</p>}
        <h2 className="headline flex items-center gap-2 text-lg"><span aria-hidden className="h-4 w-[3px] bg-brand" />{title}</h2>
      </div>
      {action ?? (href && <a href={href} className="tap text-xs font-medium text-accent hover:underline">View all →</a>)}
    </div>
  );
}
