import Link from "next/link";
import { CATEGORY_NAV, EXTRA_NAV, MAIN_NAV, REGION_NAV } from "@/components/layout/nav";

export const metadata = { title: "More" };

export default function MorePage() {
  const groups = [
    { title: "Browse", items: MAIN_NAV },
    { title: "Categories", items: CATEGORY_NAV },
    { title: "Regions", items: REGION_NAV },
    { title: "You", items: [...EXTRA_NAV, { href: "/about", label: "About & sources", icon: EXTRA_NAV[1].icon }] },
  ];
  return (
    <div className="space-y-8">
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="eyebrow mb-2">{g.title}</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {g.items.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2.5 text-sm text-ink hover:border-accent">
                  <Icon className="h-4 w-4 text-muted" aria-hidden />{label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
