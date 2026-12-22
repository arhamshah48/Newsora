"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const noop = () => () => {};

/**
 * Renders its children once the page has hydrated. Page data is fetched in the browser, and on a slow connection a
 * page's code can arrive after that data has: the page would then render with data the server's HTML didn't have,
 * which React reports as a hydration error. During hydration this renders the same placeholder as the server; on
 * client-side navigation it renders the children at once.
 */
export default function AfterHydration({ children }: { children: ReactNode }) {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  return hydrated ? <>{children}</> : <div className="min-h-[60vh]" aria-busy="true" />;
}
