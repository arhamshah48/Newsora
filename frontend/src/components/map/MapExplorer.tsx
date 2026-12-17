"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import CountryPanel from "./CountryPanel";
import type { MapFocus } from "./WorldMap";

const WorldMap = dynamic(() => import("./WorldMap"), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full rounded-md" aria-label="Loading map" />,
});

/** Map + country drawer, shared by the home page and Explore World. */
export default function MapExplorer({ className, focus }: { className?: string; focus?: MapFocus | null }) {
  const [iso, setIso] = useState<string | null>(null);
  const close = useCallback(() => setIso(null), []);
  return (
    <>
      <WorldMap className={className} onSelectCountry={setIso} selected={iso} focus={focus} />
      {iso && <CountryPanel iso={iso} onClose={close} />}
    </>
  );
}
