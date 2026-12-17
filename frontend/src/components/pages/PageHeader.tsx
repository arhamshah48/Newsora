import type { ReactNode } from "react";

export default function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 animate-riseIn">
      {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
      <h1 className="headline text-3xl md:text-4xl">{title}</h1>
      {children && <div className="mt-2 max-w-3xl text-sm text-muted">{children}</div>}
      <div className="rule-gradient mt-4 w-24 opacity-90" aria-hidden />
    </header>
  );
}
