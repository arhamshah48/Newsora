import clsx from "clsx";
import { Sparkles } from "lucide-react";
import type { SummaryType } from "@/lib/types";

/**
 * Shows a summary with an honest label: "AI summary" (generated from all participating reports and
 * validated) or "Publisher excerpt" (the publisher's own description, unmodified).
 */
export default function Summary({ text, type, clamp, className, showLabel = true }: {
  text: string | null | undefined; type: SummaryType; clamp?: number; className?: string; showLabel?: boolean;
}) {
  if (!text) return null;
  const clampCls = clamp === 2 ? "line-clamp-2" : clamp === 3 ? "line-clamp-3" : clamp === 4 ? "line-clamp-4" : undefined;
  return (
    <div className={className}>
      {showLabel && (
        <p className="mb-1 inline-flex items-center gap-1 text-2xs font-medium uppercase tracking-wider text-faint">
          {type === "AI" ? <><Sparkles className="h-3 w-3 text-accent" aria-hidden /> AI summary</> : "Publisher excerpt"}
        </p>
      )}
      <p className={clsx("text-sm leading-relaxed text-muted", clampCls)}>{text}</p>
    </div>
  );
}
