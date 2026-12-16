import Link from "next/link";
import clsx from "clsx";

/** Text wordmark: "WhatsNew" in ink, "Peeps" in accent, preceded by a small live-signal mark. */
export default function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={clsx("group inline-flex items-center gap-2 select-none", className)} aria-label="WhatsNewPeeps home">
      <span aria-hidden className="relative flex h-6 w-6 items-center justify-center rounded-[5px] border border-accent/40 bg-accent/10">
        <span className="h-2 w-2 rounded-full bg-accent" />
        <span className="absolute h-4 w-4 rounded-full border border-accent/50" />
      </span>
      {!compact && (
        <span className="font-serif text-[1.2rem] font-bold leading-none tracking-tight">
          <span className="text-ink">WhatsNew</span>
          <span className="text-accent">Peeps</span>
        </span>
      )}
    </Link>
  );
}
