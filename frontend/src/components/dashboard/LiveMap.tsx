"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl, { type GeoJSONSource, type Map as MLMap, type MapGeoJSONFeature } from "maplibre-gl";
import type { Feature, FeatureCollection } from "geojson";
import type { Incident } from "@/lib/types";
import { circleRing, type Office } from "@/lib/alerts";
import { safeHref, timeAgo } from "@/lib/format";
import { KIND, KINDS } from "./kinds";
import { incidentSearchTerms, xAccountsAt, xIncidentUrl } from "@/lib/xAccounts";

const STYLE = { dark: "https://tiles.openfreemap.org/styles/dark", light: "https://tiles.openfreemap.org/styles/positron" };
export const CANADA_BOUNDS: [[number, number], [number, number]] = [[-128, 42], [-56, 57]];
export const CANADA_VIEW = { center: [-96, 55] as [number, number], zoom: 2.8 };

/** Where to move the map. radiusKm fits a circle of that size around the point (used for an office's surroundings). */
export interface MapFocus { lat: number; lon: number; zoom?: number; radiusKm?: number; incidentId?: string; nonce: number }

const kindColor = ["match", ["get", "kind"], ...KINDS.flatMap((k) => [k.kind, k.color]), "#3b82f6"] as unknown as string;
const empty: FeatureCollection = { type: "FeatureCollection", features: [] };

function isArea(i: Incident) { return i.geometry?.type === "Polygon" || i.geometry?.type === "MultiPolygon"; }

function toCollections(incidents: Incident[]) {
  const points: Feature[] = [], areas: Feature[] = [], lines: Feature[] = [];
  for (const i of incidents) {
    const props = { id: i.id, kind: i.kind, severity: i.severity, active: i.active };
    if (isArea(i)) areas.push({ type: "Feature", properties: props, geometry: i.geometry as never });
    else {
      if (i.geometry?.type === "LineString") lines.push({ type: "Feature", properties: props, geometry: i.geometry as never });
      points.push({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: [i.lon, i.lat] } });
    }
  }
  // Mildest areas first so severe ones draw on top.
  areas.sort((a, b) => Number(a.properties?.severity) - Number(b.properties?.severity));
  return { points: { type: "FeatureCollection", features: points } as FeatureCollection,
    areas: { type: "FeatureCollection", features: areas } as FeatureCollection,
    lines: { type: "FeatureCollection", features: lines } as FeatureCollection };
}

function officeCollections(offices: Office[]) {
  return {
    rings: { type: "FeatureCollection", features: offices.map((o) => ({ type: "Feature", properties: { id: o.id },
      geometry: { type: "Polygon", coordinates: [circleRing(o.lat, o.lon, o.radiusKm)] } })) } as FeatureCollection,
    pins: { type: "FeatureCollection", features: offices.map((o) => ({ type: "Feature", properties: { id: o.id, name: o.name },
      geometry: { type: "Point", coordinates: [o.lon, o.lat] } })) } as FeatureCollection,
  };
}

/** Popup content built with DOM APIs only: feed text is never interpreted as HTML. */
function popupContent(i: Incident): HTMLElement {
  const root = document.createElement("div");
  root.className = "max-w-[260px] text-xs leading-snug";
  const head = document.createElement("div");
  head.className = "mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider";
  head.style.color = KIND[i.kind].color;
  head.textContent = `${KIND[i.kind].label} · ${["", "Info", "Minor", "Moderate", "Severe"][i.severity]}`;
  const title = document.createElement("div");
  title.className = "text-[13px] font-semibold text-ink";
  title.textContent = i.title;
  root.append(head, title);
  if (i.area) { const a = document.createElement("div"); a.className = "mt-0.5 text-muted"; a.textContent = i.area; root.append(a); }
  if (i.description) {
    const d = document.createElement("div");
    d.className = "mt-1.5 text-muted";
    d.textContent = i.description.length > 220 ? `${i.description.slice(0, 220)}…` : i.description;
    root.append(d);
  }
  const meta = document.createElement("div");
  meta.className = "mt-1.5 text-faint";
  const when = i.updatedAt ?? i.startsAt ?? i.firstSeen;
  meta.textContent = `${i.publisher}${when ? ` · ${timeAgo(when, Date.now())}` : ""}${i.active ? "" : " · cleared"}`;
  root.append(meta);
  const href = safeHref(i.url);
  if (href) {
    const a = document.createElement("a");
    a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer nofollow";
    a.className = "mt-1.5 inline-block text-accent hover:underline";
    a.textContent = "Official source ↗";
    root.append(a);
  }
  // Police and road incidents: link to the area's official X account, searched for this incident's streets.
  const accounts = i.kind === "POLICE" || i.kind === "ROAD" ? xAccountsAt(i.lat, i.lon, { kind: i.kind, title: i.title }) : [];
  if (accounts.length) {
    const terms = incidentSearchTerms(i.area, i.title);
    const row = document.createElement("div");
    row.className = "mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-1.5 text-faint";
    row.append(terms.length ? `Posts on X about ${terms.join(" & ")}:` : "Updates on X:");
    for (const acc of accounts) {
      const x = document.createElement("a");
      x.href = xIncidentUrl(acc.handle, terms, i.startsAt ?? i.firstSeen); x.target = "_blank"; x.rel = "noopener noreferrer nofollow";
      x.title = terms.length ? `Search ${acc.name}'s posts for ${terms.join(" and ")} (sign in to X to see results)` : acc.name;
      x.className = "font-medium text-ink hover:text-accent";
      x.textContent = `@${acc.handle}`;
      row.append(x);
    }
    root.append(row);
  }
  return root;
}

export default function LiveMap({ theme, incidents, offices, selectedId, onSelect, onOffice, pickMode, onPick, focus, fitOffices }: {
  theme: "dark" | "light";
  incidents: Incident[];
  offices: Office[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onOffice?: (id: string) => void;
  pickMode: boolean;
  onPick: (lat: number, lon: number) => void;
  focus: MapFocus | null;
  fitOffices: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const byId = useRef(new Map<string, Incident>());
  byId.current = new Map(incidents.map((i) => [i.id, i]));
  const cb = useRef({ onSelect, onPick, pickMode, onOffice });
  cb.current = { onSelect, onPick, pickMode, onOffice };

  const openPopup = (i: Incident, at?: [number, number]) => {
    const map = mapRef.current;
    if (!map) return;
    popupRef.current?.remove();
    popupRef.current = new maplibregl.Popup({ closeButton: true, closeOnClick: false, offset: 10, maxWidth: "280px" })
      .setLngLat(at ?? [i.lon, i.lat]).setDOMContent(popupContent(i)).addTo(map);
    popupRef.current.on("close", () => cb.current.onSelect(null));
  };

  // Create the map once per theme (the parent keys this component by theme).
  useEffect(() => {
    if (!container.current) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: STYLE[theme],
      // With no offices, fit southern Canada (where nearly everyone lives) to whatever screen size this is.
      ...(offices.length
        ? { center: [offices[0].lon, offices[0].lat] as [number, number], zoom: 10 }
        : { bounds: CANADA_BOUNDS, fitBoundsOptions: { padding: 20 } }),
      maxZoom: 17,
      attributionControl: { compact: true, customAttribution: "Data: Toronto Police Service, Environment Canada, City of Toronto, Region of Waterloo, City of Cambridge, City of Brampton, DriveBC, Hydro-Québec (CC BY-NC 4.0), USGS, GDACS" },
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    map.addControl(new maplibregl.GeolocateControl({ trackUserLocation: false, showUserLocation: true }), "bottom-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    map.on("error", (e) => { if (!map.loaded() && /style|fetch/i.test(String(e.error?.message))) setFailed(true); });
    mapRef.current = map;

    map.on("load", () => {
      const officeStroke = theme === "dark" ? "#F3F4F6" : "#FFFFFF";
      const officeColor = "#E65127"; // Signal coral: saved locations are the reader's own markers
      map.addSource("areas", { type: "geojson", data: empty });
      map.addSource("lines", { type: "geojson", data: empty });
      map.addSource("points", { type: "geojson", data: empty, cluster: true, clusterMaxZoom: 11, clusterRadius: 38,
        clusterProperties: { maxSev: ["max", ["get", "severity"]] } });
      map.addSource("office-rings", { type: "geojson", data: empty });
      map.addSource("office-pins", { type: "geojson", data: empty });

      map.addLayer({ id: "area-fill", type: "fill", source: "areas",
        paint: { "fill-color": kindColor, "fill-opacity": ["match", ["get", "severity"], 4, 0.22, 3, 0.14, 0.07] } });
      map.addLayer({ id: "area-line", type: "line", source: "areas",
        paint: { "line-color": kindColor, "line-width": ["match", ["get", "severity"], 4, 1.6, 3, 1.1, 0.6], "line-opacity": 0.8 } });
      map.addLayer({ id: "road-lines", type: "line", source: "lines", layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": kindColor, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 1.5, 12, 4], "line-opacity": 0.75 } });

      map.addLayer({ id: "office-ring-fill", type: "fill", source: "office-rings", paint: { "fill-color": officeColor, "fill-opacity": 0.07 } });
      map.addLayer({ id: "office-ring-line", type: "line", source: "office-rings",
        paint: { "line-color": officeColor, "line-width": 1.5, "line-dasharray": [3, 2] } });

      map.addLayer({ id: "clusters", type: "circle", source: "points", filter: ["has", "point_count"],
        paint: {
          "circle-color": ["step", ["get", "maxSev"], "#475569", 3, "#d97706", 4, "#dc2626"],
          "circle-radius": ["step", ["get", "point_count"], 13, 10, 17, 50, 22, 200, 27],
          "circle-opacity": 0.85, "circle-stroke-width": 2, "circle-stroke-color": "rgba(255,255,255,0.35)",
        } });
      map.addLayer({ id: "cluster-count", type: "symbol", source: "points", filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 11 },
        paint: { "text-color": "#ffffff" } });
      // Radar rings on severe incidents; radius and opacity are animated below.
      map.addLayer({ id: "point-halo", type: "circle", source: "points",
        filter: ["all", ["!", ["has", "point_count"]], [">=", ["get", "severity"], 3], ["get", "active"]],
        paint: { "circle-color": "transparent", "circle-radius": 16, "circle-stroke-color": kindColor, "circle-stroke-width": 2,
          "circle-stroke-opacity": 0.3, "circle-pitch-alignment": "map" } });
      map.addLayer({ id: "point", type: "circle", source: "points", filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": kindColor,
          "circle-radius": ["match", ["get", "severity"], 4, 8, 3, 6.5, 2, 5, 4],
          "circle-opacity": ["case", ["get", "active"], 0.95, 0.4],
          "circle-stroke-width": ["match", ["get", "severity"], 4, 2, 3, 1.5, 1],
          "circle-stroke-color": officeStroke,
        } });
      map.addLayer({ id: "point-selected", type: "circle", source: "points", filter: ["==", ["get", "id"], ""],
        paint: { "circle-radius": 13, "circle-color": "transparent", "circle-stroke-width": 2.5, "circle-stroke-color": officeColor } });

      map.addLayer({ id: "office-pulse", type: "circle", source: "office-pins",
        paint: { "circle-color": "transparent", "circle-radius": 10, "circle-stroke-color": officeColor, "circle-stroke-width": 2, "circle-stroke-opacity": 0.4 } });
      map.addLayer({ id: "office-pin", type: "circle", source: "office-pins",
        paint: { "circle-radius": 7, "circle-color": officeColor, "circle-stroke-width": 2.5, "circle-stroke-color": officeStroke } });
      map.addLayer({ id: "office-label", type: "symbol", source: "office-pins",
        layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Bold"], "text-size": 12, "text-offset": [0, 1.3], "text-anchor": "top" },
        paint: { "text-color": theme === "dark" ? "#F3F4F6" : "#1E242B", "text-halo-color": theme === "dark" ? "#11151C" : "#ffffff", "text-halo-width": 1.5 } });

      map.on("click", (e) => {
        if (cb.current.pickMode) { cb.current.onPick(e.lngLat.lat, e.lngLat.lng); return; }
        const officeHit = map.queryRenderedFeatures(e.point, { layers: ["office-pin", "office-label"] })[0];
        if (officeHit && cb.current.onOffice) { popupRef.current?.remove(); cb.current.onOffice(String(officeHit.properties.id)); return; }
        const hit = map.queryRenderedFeatures(e.point, { layers: ["clusters", "point", "road-lines", "area-fill"] });
        const f = hit[0] as MapGeoJSONFeature | undefined;
        if (!f) return;
        if (f.layer.id === "clusters") {
          const src = map.getSource("points") as GeoJSONSource;
          src.getClusterExpansionZoom(f.properties.cluster_id as number).then((z) => {
            map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: z + 0.5 });
          }).catch(() => {});
          return;
        }
        // Prefer the most severe area when several weather alerts overlap.
        const pick = f.layer.id === "area-fill"
          ? hit.filter((h) => h.layer.id === "area-fill").sort((a, b) => Number(b.properties.severity) - Number(a.properties.severity))[0]
          : f;
        const i = byId.current.get(String(pick.properties.id));
        if (!i) return;
        cb.current.onSelect(i.id);
        openPopup(i, isArea(i) ? [e.lngLat.lng, e.lngLat.lat] : undefined);
      });
      for (const layer of ["clusters", "point", "road-lines", "area-fill", "office-pin", "office-label"]) {
        map.on("mouseenter", layer, () => { if (!cb.current.pickMode) map.getCanvas().style.cursor = "pointer"; });
        map.on("mouseleave", layer, () => { if (!cb.current.pickMode) map.getCanvas().style.cursor = ""; });
      }
      // Keep the attribution collapsed to its (i) button so it does not cover the map on phones.
      container.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      setReady(true);
    });
    return () => { popupRef.current?.remove(); map.remove(); mapRef.current = null; setReady(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  // Radar pulse: the one continuous motion on the page. Throttled to ~30 fps, paused while the tab is hidden,
  // and left as a static ring when the visitor prefers reduced motion.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || t - last < 33) return;
      last = t;
      const ease = (p: number) => 1 - Math.pow(1 - p, 3);
      const a = ease((t % 2400) / 2400);
      const b = ease(((t + 1200) % 2400) / 2400);
      try {
        map.setPaintProperty("office-pulse", "circle-radius", 8 + a * 26);
        map.setPaintProperty("office-pulse", "circle-stroke-opacity", 0.55 * (1 - a));
        map.setPaintProperty("point-halo", "circle-radius", ["+", ["match", ["get", "severity"], 4, 9, 7], b * 18]);
        map.setPaintProperty("point-halo", "circle-stroke-opacity", 0.6 * (1 - b));
      } catch { /* style is being replaced */ }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const c = toCollections(incidents);
    (map.getSource("points") as GeoJSONSource).setData(c.points);
    (map.getSource("areas") as GeoJSONSource).setData(c.areas);
    (map.getSource("lines") as GeoJSONSource).setData(c.lines);
  }, [ready, incidents]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const c = officeCollections(offices);
    (map.getSource("office-rings") as GeoJSONSource).setData(c.rings);
    (map.getSource("office-pins") as GeoJSONSource).setData(c.pins);
  }, [ready, offices]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    map.setFilter("point-selected", ["==", ["get", "id"], selectedId ?? ""]);
  }, [ready, selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    map.getCanvas().style.cursor = pickMode ? "crosshair" : "";
  }, [ready, pickMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focus) return;
    const i = focus.incidentId ? byId.current.get(focus.incidentId) : undefined;
    if (focus.radiusKm) {
      const dLat = focus.radiusKm / 110.57, dLon = focus.radiusKm / (111.32 * Math.cos((focus.lat * Math.PI) / 180));
      map.fitBounds([[focus.lon - dLon, focus.lat - dLat], [focus.lon + dLon, focus.lat + dLat]], { padding: 40, duration: 900 });
    } else if (i?.bbox && isArea(i)) {
      map.fitBounds([[i.bbox[0], i.bbox[1]], [i.bbox[2], i.bbox[3]]], { padding: 60, maxZoom: 9, duration: 900 });
    } else {
      map.flyTo({ center: [focus.lon, focus.lat], zoom: Math.max(map.getZoom(), focus.zoom ?? 13), duration: 900 });
    }
    if (i) openPopup(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, focus?.nonce]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !fitOffices || !offices.length) return;
    if (offices.length === 1) { map.flyTo({ center: [offices[0].lon, offices[0].lat], zoom: 11.5, duration: 900 }); return; }
    const b = new maplibregl.LngLatBounds();
    for (const o of offices) b.extend([o.lon, o.lat]);
    map.fitBounds(b, { padding: 80, maxZoom: 12, duration: 900 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fitOffices]);

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full" role="application" aria-label="Live incident map" />
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center bg-bg/80 p-6 text-center text-sm text-muted">
          The base map couldn&apos;t load. Incidents are still listed in the panel.
        </div>
      )}
    </div>
  );
}
