"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import maplibregl, { type GeoJSONSource, type Map as MLMap, type MapGeoJSONFeature } from "maplibre-gl";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Layers, LocateFixed } from "lucide-react";
import { api } from "@/lib/api";
import { usePrefs } from "@/lib/storage";
import { useTheme } from "@/lib/site";
import type { MapEventType } from "@/lib/types";
import { flag, safeHref, timeAgo } from "@/lib/format";
import { LAYER_COLOR, MAP_LAYERS } from "./layers";
import { buildFeatures } from "./buildFeatures";
import { isDarkTheme } from "@/lib/themes";

const PALETTE = {
  dark: { water: "#0d1117", land: "#19202a", hot: "#3a2a26", border: "#27303f", hover: "#222b38", selected: "#E65127" },
  light: { water: "#eceef1", land: "#ffffff", hot: "#fadcd1", border: "#d6d9de", hover: "#fff3ee", selected: "#E65127" },
};

const WORLD_VIEW = { center: [15, 22] as [number, number], zoom: 1.15 };

/** Narrows the map to a region and/or topic: outlines countries, keeps matching markers and flies to a view. */
export interface MapFocus {
  countries?: string[] | null;
  types?: MapEventType[] | null;
  storyIds?: number[] | null;
  view?: { center: [number, number]; zoom: number } | null;
}

export default function WorldMap({ onSelectCountry, selected, className, interactiveHint = true, focus }: {
  onSelectCountry: (iso: string) => void;
  selected?: string | null;
  className?: string;
  interactiveHint?: boolean;
  focus?: MapFocus | null;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const [enabled, setEnabled] = useState<Record<MapEventType, boolean>>({
    MAJOR: true, BREAKING: true, DISASTER: true, WEATHER: true, ECONOMIC: true, CYBER: true,
  });
  const [showLayers, setShowLayers] = useState(false);
  const { prefs } = usePrefs();
  const theme = isDarkTheme(useTheme().theme) ? "dark" : "light";
  const selectRef = useRef(onSelectCountry);
  selectRef.current = onSelectCountry;

  const { data } = useQuery({ queryKey: ["map"], queryFn: api.map, refetchInterval: prefs.autoUpdate ? 180_000 : false });
  const features = useMemo(() => {
    let events = data?.events ?? [];
    const countries = focus?.countries ? new Set(focus.countries) : null;
    if (countries) events = events.filter((e) => e.country != null && countries.has(e.country));
    if (focus?.types) {
      const types = new Set(focus.types);
      events = events.filter((e) => types.has(e.type));
    } else if (focus?.storyIds) {
      const ids = new Set(focus.storyIds);
      events = events.filter((e) => e.storyId != null && ids.has(e.storyId));
    }
    return buildFeatures(events);
  }, [data, focus?.countries, focus?.types, focus?.storyIds]);

  // Create the map once.
  useEffect(() => {
    if (!container.current || mapRef.current) return;
    const p = PALETTE[theme];
    const map = new maplibregl.Map({
      container: container.current,
      style: { version: 8, sources: {}, layers: [{ id: "water", type: "background", paint: { "background-color": p.water } }] },
      center: WORLD_VIEW.center,
      zoom: WORLD_VIEW.zoom,
      minZoom: 0.6,
      maxZoom: 7,
      renderWorldCopies: false,
      attributionControl: { compact: true, customAttribution: "Boundaries: Natural Earth · Hazards: USGS, GDACS" },
      dragRotate: false,
      pitchWithRotate: false,
      cooperativeGestures: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;

    map.on("load", () => {
      map.addSource("countries", { type: "geojson", data: "/geo/countries.geojson", promoteId: "iso2" });
      map.addLayer({
        id: "country-fill", type: "fill", source: "countries",
        paint: {
          "fill-color": ["case",
            ["boolean", ["feature-state", "hover"], false], p.hover,
            ["interpolate", ["linear"], ["coalesce", ["feature-state", "activity"], 0], 0, p.land, 1, p.hot]],
        },
      });
      map.addLayer({ id: "country-line", type: "line", source: "countries", paint: { "line-color": p.border, "line-width": 0.6 } });
      map.addLayer({
        id: "country-selected", type: "line", source: "countries",
        paint: { "line-color": p.selected, "line-width": 1.6 }, filter: ["==", ["get", "iso2"], ""],
      });
      map.addLayer({
        id: "country-focus", type: "line", source: "countries",
        paint: { "line-color": p.selected, "line-width": 1.1, "line-opacity": 0.85 }, filter: ["in", ["get", "iso2"], ["literal", []]],
      });
      map.addSource("events", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "event-halo", type: "circle", source: "events",
        filter: ["==", ["get", "type"], "BREAKING"],
        paint: { "circle-radius": 16, "circle-color": LAYER_COLOR.BREAKING, "circle-opacity": 0.18, "circle-blur": 0.4 },
      });
      map.addLayer({
        id: "event-points", type: "circle", source: "events",
        paint: {
          "circle-color": ["match", ["get", "type"], ...MAP_LAYERS.flatMap((l) => [l.type, l.color]), "#3b82f6"] as unknown as string,
          "circle-radius": ["case", ["==", ["get", "precision"], "EXACT"],
            ["match", ["get", "severity"], "red", 8, "orange", 7, "yellow", 5.5, 4.5],
            ["interpolate", ["linear"], ["get", "count"], 1, 5, 5, 9, 15, 13]],
          "circle-opacity": ["case", ["==", ["get", "precision"], "EXACT"], 0.95, 0.85],
          // Official-data markers get a ring so they are distinguishable without relying on colour.
          "circle-stroke-width": ["case", ["==", ["get", "precision"], "EXACT"], 2, 0.5],
          "circle-stroke-color": theme === "dark" ? "#F3F4F6" : "#1E242B",
        },
      });

      let hovered: string | number | undefined;
      const tooltip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12, className: "wnp-tip" });
      map.on("mousemove", "country-fill", (e) => {
        const f = e.features?.[0] as MapGeoJSONFeature | undefined;
        if (!f) return;
        if (hovered !== undefined && hovered !== f.id) map.setFeatureState({ source: "countries", id: hovered }, { hover: false });
        hovered = f.id;
        map.setFeatureState({ source: "countries", id: hovered! }, { hover: true });
        map.getCanvas().style.cursor = "pointer";
        const stories = (map.getFeatureState({ source: "countries", id: hovered! })?.stories as number | undefined) ?? 0;
        const el = document.createElement("div");
        el.className = "text-xs";
        const name = document.createElement("div");
        name.className = "font-medium";
        name.textContent = `${flag(String(f.properties?.iso2))} ${f.properties?.name ?? ""}`;
        const sub = document.createElement("div");
        sub.className = "text-[11px] opacity-70";
        sub.textContent = stories > 0 ? `${stories} stor${stories === 1 ? "y" : "ies"} in the last 48 hrs` : "No recent stories";
        el.append(name, sub);
        tooltip.setLngLat(e.lngLat).setDOMContent(el).addTo(map);
      });
      map.on("mouseleave", "country-fill", () => {
        if (hovered !== undefined) map.setFeatureState({ source: "countries", id: hovered }, { hover: false });
        hovered = undefined;
        map.getCanvas().style.cursor = "";
        tooltip.remove();
      });
      map.on("click", (e) => {
        const markers = map.queryRenderedFeatures(e.point, { layers: ["event-points"] });
        if (markers.length > 0) {
          tooltip.remove();
          openMarkerPopup(map, markers[0] as MapGeoJSONFeature, e.lngLat);
          return;
        }
        const countries = map.queryRenderedFeatures(e.point, { layers: ["country-fill"] });
        const iso = countries[0]?.properties?.iso2;
        if (iso) selectRef.current(String(iso));
      });
      map.on("mouseenter", "event-points", () => { map.getCanvas().style.cursor = "pointer"; });
      setReady(true);
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(container.current);
    return () => { ro.disconnect(); map.remove(); mapRef.current = null; setReady(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Data -> sources / feature state.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource("events") as GeoJSONSource | undefined)?.setData(features);
    const counts = data?.countries ?? [];
    const max = Math.max(1, ...counts.map((c) => c.stories));
    map.removeFeatureState({ source: "countries" });
    for (const c of counts) {
      map.setFeatureState({ source: "countries", id: c.iso2 }, { activity: Math.log(c.stories + 1) / Math.log(max + 1), stories: c.stories });
    }
  }, [features, data, ready]);

  // Layer toggles.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const on = (Object.keys(enabled) as MapEventType[]).filter((k) => enabled[k]);
    map.setFilter("event-points", ["in", ["get", "type"], ["literal", on]]);
    map.setLayoutProperty("event-halo", "visibility", enabled.BREAKING ? "visible" : "none");
  }, [enabled, ready]);

  // Selection outline.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setFilter("country-selected", ["==", ["get", "iso2"], selected ?? ""]);
  }, [selected, ready]);

  // Region/topic focus: outline and camera.
  const focusKey = focus?.countries?.join(",") ?? "";
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setFilter("country-focus", ["in", ["get", "iso2"], ["literal", focusKey ? focusKey.split(",") : []]]);
  }, [focusKey, ready]);
  const view = focus?.view;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const v = view ?? WORLD_VIEW;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.flyTo({ center: v.center, zoom: v.zoom, duration: reduce ? 0 : 900 });
  }, [view?.center[0], view?.center[1], view?.zoom, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // Theme.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const p = PALETTE[theme];
    map.setPaintProperty("water", "background-color", p.water);
    map.setPaintProperty("country-line", "line-color", p.border);
    map.setPaintProperty("country-selected", "line-color", p.selected);
    map.setPaintProperty("country-focus", "line-color", p.selected);
    map.setPaintProperty("country-fill", "fill-color", ["case",
      ["boolean", ["feature-state", "hover"], false], p.hover,
      ["interpolate", ["linear"], ["coalesce", ["feature-state", "activity"], 0], 0, p.land, 1, p.hot]]);
    map.setPaintProperty("event-points", "circle-stroke-color", theme === "dark" ? "#F3F4F6" : "#1E242B");
  }, [theme, ready]);

  const reset = () => mapRef.current?.flyTo({ center: WORLD_VIEW.center, zoom: WORLD_VIEW.zoom, duration: 800 });

  return (
    <div className={clsx("relative overflow-hidden rounded-md border border-line", className)}>
      {/* maplibre sets position:relative on its container, so it gets its own full-size box inside an absolute wrapper. */}
      <div className="absolute inset-0">
        <div ref={container} className="h-full w-full" role="application" aria-label="Interactive world news map. Select a country to see its news." />
      </div>
      {!ready && <div className="skeleton absolute inset-0" aria-hidden />}

      <div className="absolute left-3 top-3 flex gap-2">
        <button onClick={reset} className="btn bg-surface/90 px-2 py-1 text-xs backdrop-blur" title="Reset to global view">
          <LocateFixed className="h-3.5 w-3.5" /> Global view
        </button>
        <button onClick={() => setShowLayers((s) => !s)} className="btn bg-surface/90 px-2 py-1 text-xs backdrop-blur" aria-expanded={showLayers}>
          <Layers className="h-3.5 w-3.5" /> Layers
        </button>
      </div>

      {showLayers && (
        <div className="absolute left-3 top-12 z-10 w-64 rounded-md border border-line bg-surface/95 p-3 shadow-xl backdrop-blur">
          <p className="eyebrow mb-2">Map layers</p>
          <ul className="space-y-1.5">
            {MAP_LAYERS.map((l) => (
              <li key={l.type}>
                <label className="flex cursor-pointer items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1 accent-[#E65127]" checked={enabled[l.type]}
                         onChange={(e) => setEnabled((s) => ({ ...s, [l.type]: e.target.checked }))} />
                  <span>
                    <span className="flex items-center gap-1.5 text-ink"><span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />{l.label}</span>
                    <span className="block text-2xs text-faint">{l.description}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex items-center gap-1.5 border-t border-line pt-2 text-2xs text-faint">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-ink" />White ring: official data at its exact location. Other markers are country-level.
          </p>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2 left-3 hidden max-w-[calc(100%-13rem)] flex-wrap sm:flex items-center gap-x-3 gap-y-1 rounded bg-surface/80 px-2 py-1 text-2xs text-muted backdrop-blur">
        {MAP_LAYERS.filter((l) => enabled[l.type]).map((l) => (
          <span key={l.type} className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: l.color }} />{l.label.replace(" news", "").replace(" events", "")}</span>
        ))}
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full border-2 border-ink" />Official data, exact location</span>
        <span className="hidden sm:inline">· Other markers are country-level</span>
      </div>
      {interactiveHint && ready && (
        <p className="pointer-events-none absolute right-3 top-[84px] hidden rounded bg-surface/80 px-2 py-1 text-2xs text-faint backdrop-blur md:block">
          Click a country for its news
        </p>
      )}
    </div>
  );
}

/** Popup for a marker, built with DOM APIs (textContent) so feed text can never inject markup. */
function openMarkerPopup(map: MLMap, f: MapGeoJSONFeature, lngLat: maplibregl.LngLat) {
  const props = f.properties as { type: MapEventType; precision: string; country: string | null; items: string };
  let items: { title: string; storyId: number | null; sourceUrl: string | null; time: string | null; verified: boolean }[] = [];
  try { items = JSON.parse(props.items); } catch { /* ignore */ }
  const layer = MAP_LAYERS.find((l) => l.type === props.type);
  const root = document.createElement("div");
  root.style.maxWidth = "280px";
  const head = document.createElement("div");
  head.className = "text-[11px] font-semibold uppercase tracking-wider";
  head.style.color = layer?.color ?? "inherit";
  head.textContent = layer?.label ?? props.type;
  root.append(head);
  const note = document.createElement("div");
  note.className = "mb-1.5 text-[11px] opacity-70";
  note.textContent = props.precision === "EXACT"
    ? "Official monitoring data · exact location"
    : `Country-level indicator${props.country ? ` · ${flag(props.country)} ${props.country}` : ""}`;
  root.append(note);
  const list = document.createElement("ul");
  list.className = "space-y-1.5";
  for (const it of items) {
    const li = document.createElement("li");
    li.className = "text-[13px] leading-snug";
    const href = it.storyId ? `/story/${it.storyId}` : safeHref(it.sourceUrl);
    const a = document.createElement(href ? "a" : "span");
    a.textContent = it.title;
    if (href && a instanceof HTMLAnchorElement) {
      a.href = href;
      a.className = "hover:underline";
      if (!it.storyId) { a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; }
    }
    li.append(a);
    if (it.time) {
      const t = document.createElement("div");
      t.className = "text-[11px] opacity-60";
      t.textContent = timeAgo(it.time);
      li.append(t);
    }
    list.append(li);
  }
  root.append(list);
  new maplibregl.Popup({ offset: 10, maxWidth: "300px" }).setLngLat(lngLat).setDOMContent(root).addTo(map);
}
