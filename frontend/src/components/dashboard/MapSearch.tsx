"use client";

import clsx from "clsx";
import { MapPin } from "lucide-react";
import AddressSearch, { shortPlace } from "./AddressSearch";

export { shortPlace };

/** A place the reader looked up: the map centres on it and measures incident distances from it. */
export interface SearchedPlace { lat: number; lon: number; label: string; name: string }

/** The live map's address search, and a note on how many incidents are near the place found. */
export default function MapSearch({ place, nearby, onPlace }: {
  place: SearchedPlace | null;
  nearby: number;
  onPlace: (p: SearchedPlace | null) => void;
}) {
  return (
    <div className="pointer-events-auto w-full md:w-80">
      <AddressSearch label="Find an address on the map" placeholder="Find an address or place" hasValue={!!place}
                     onPick={(r, name) => onPlace({ lat: r.lat, lon: r.lon, label: r.label, name })} onClear={() => onPlace(null)} />
      {place && (
        <p className={clsx("mt-1 flex items-center gap-1.5 truncate text-xs md:rounded-md md:bg-surface/95 md:px-2 md:py-1 md:shadow-sm md:backdrop-blur", nearby ? "text-ink" : "text-muted")}
           aria-live="polite">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D93025]" aria-hidden />
          <span className="truncate">
            {nearby ? `${nearby} active incident${nearby === 1 ? "" : "s"} within 2 km` : "No active incidents within 2 km"}
            <span className="text-faint">. Distances are measured from here.</span>
          </span>
        </p>
      )}
    </div>
  );
}
