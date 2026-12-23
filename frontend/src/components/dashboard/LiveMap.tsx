"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl, { type GeoJSONSource, type Map as MLMap, type MapGeoJSONFeature } from "maplibre-gl";
import type { Feature, FeatureCollection } from "geojson";
import type { Incident } from "@/lib/types";
import { circleRing, distanceKm, type Office } from "@/lib/alerts";
import { safeHref, timeAgo } from "@/lib/format";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Globe2, Map as MapIcon } from "lucide-react";
import { KIND, KINDS, SEVERITY, weatherTier } from "./kinds";
import { xAccountsAt, xUrl } from "@/lib/xAccounts";
import { incidentDetails } from "@/lib/incidentDetails";
import { IncidentSheet, sheetMode } from "./incidentSheet";

const STYLE = { dark: "https://tiles.openfreemap.org/styles/dark", light: "https://tiles.openfreemap.org/styles/liberty" };

/**
 * Familiar street-map colours for the light basemap (pale land, green parks, blue water, white streets with grey edges,
 * yellow highways), applied over OpenFreeMap's Liberty style. Layers missing from the style are skipped.
 */
const STREET_COLOURS: [layer: string, prop: string, value: string][] = [
  ["background", "background-color", "#F5F6F7"],
  ["landuse_residential", "fill-color", "#F1F2F4"],
  ["park", "fill-color", "#C6E8B9"],
  ["landcover_grass", "fill-color", "#CDEBC0"],
  ["landcover_wood", "fill-color", "#BFE3B0"],
  ["landuse_cemetery", "fill-color", "#D3E8CB"],
  ["landuse_pitch", "fill-color", "#CDEBC0"],
  ["landuse_school", "fill-color", "#E6E3F0"],
  ["landuse_hospital", "fill-color", "#F8DEDE"],
  ["water", "fill-color", "#9DC6F2"],
  ["waterway_river", "line-color", "#9DC6F2"],
  ["waterway_other", "line-color", "#9DC6F2"],
  ["building", "fill-color", "#EAEBEE"],
  ["building", "fill-outline-color", "#DCDEE2"],
  ...["road", "bridge", "tunnel"].flatMap((p): [string, string, string][] => [
    [`${p}_motorway`, "line-color", "#FDE293"],
    [`${p}_motorway_link`, "line-color", "#FDE293"],
    [`${p}_motorway_casing`, "line-color", "#F1C04F"],
    [`${p}_motorway_link_casing`, "line-color", "#F1C04F"],
    [`${p}_trunk_primary`, "line-color", "#FFFFFF"],
    [`${p}_trunk_primary_casing`, "line-color", "#D5D8DC"],
    [`${p}_secondary_tertiary`, "line-color", "#FFFFFF"],
    [`${p}_secondary_tertiary_casing`, "line-color", "#D5D8DC"],
    [`${p}_link`, "line-color", "#FFFFFF"],
    [`${p}_link_casing`, "line-color", "#D5D8DC"],
    [`${p}_minor_casing`, "line-color", "#DDE0E3"],
  ]),
  ["bridge_street_casing", "line-color", "#DDE0E3"],
  ["tunnel_street_casing", "line-color", "#DDE0E3"],
];

function applyStreetColours(map: MLMap) {
  for (const [layer, prop, value] of STREET_COLOURS) {
    if (!map.getLayer(layer)) continue;
    try { map.setPaintProperty(layer, prop, value); } catch { /* property not on this layer type */ }
  }
}

/** Where a distance is measured from: a saved location or the visitor's own position (kept in the browser only). */
interface Origin { lat: number; lon: number; name: string; you?: boolean }
const ROUTE = { light: "#1A73E8", dark: "#8AB4F8" };
const fmtDistance = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);
const fmtDuration = (s: number) => {
  const m = Math.max(1, Math.round(s / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
};

/** A driving route from /api/route (openrouteservice). Answers are kept for this page visit. */
interface Drive { meters: number; seconds: number; line: [number, number][] }
type RouteAnswer = { available: true; route: Drive } | { available: false; reason: "off" | "busy" | "none" };
const DRIVE_MAX_KM = 300;
const driveCache = new Map<string, Promise<Drive | null>>();
let drivingOff = false;
function fetchDrive(o: Origin, i: Incident): Promise<Drive | null> {
  // Your own position is rounded to about 100 m before it leaves the browser.
  const p = o.you ? 1e3 : 1e4;
  const from = `${Math.round(o.lat * p) / p},${Math.round(o.lon * p) / p}`;
  const to = `${Math.round(i.lat * 1e4) / 1e4},${Math.round(i.lon * 1e4) / 1e4}`;
  const key = `${from}|${to}`;
  let hit = driveCache.get(key);
  if (!hit) {
    hit = fetch(`/api/route?from=${from}&to=${to}`)
      .then((r) => (r.ok ? (r.json() as Promise<RouteAnswer>) : null))
      .then((a) => {
        if (a && !a.available && a.reason === "off") drivingOff = true;
        if (!a || !a.available) { if (!a || a.reason === "busy") driveCache.delete(key); return null; }
        return a.route;
      })
      .catch(() => { driveCache.delete(key); return null; });
    driveCache.set(key, hit);
  }
  return hit;
}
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
    if (isArea(i)) {
      const fill = i.kind === "WEATHER" ? weatherTier(i.title).color : KIND[i.kind].color;
      areas.push({ type: "Feature", properties: { ...props, fill, tier: i.kind === "WEATHER" ? weatherTier(i.title).key : "" }, geometry: i.geometry as never });
    }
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

/** Each incident type's icon as SVG markup, made once from our own icon set. */
const SVG_CACHE = new Map<string, string>();
function kindSvg(kind: Incident["kind"]) {
  let svg = SVG_CACHE.get(kind);
  if (!svg) { svg = renderToStaticMarkup(createElement(KIND[kind].icon, { size: 15, strokeWidth: 2 })); SVG_CACHE.set(kind, svg); }
  return svg;
}

/** Popup content built with DOM APIs only: feed text is never interpreted as HTML. */
function popupContent(i: Incident, dist: { text: string; drive?: boolean }[], onLocate?: () => void): HTMLElement {
  const root = document.createElement("div");
  root.className = "pop-root max-w-[300px] text-xs leading-snug";
  const k = KIND[i.kind];
  // Header band in the incident type's colour, with its icon (our own static SVG, never feed text).
  const head = document.createElement("div");
  head.className = "pop-head -mx-3 -mt-2.5 mb-2 flex items-center gap-2 px-3 py-2";
  head.style.setProperty("--k", k.color);
  const badge = document.createElement("span");
  badge.className = "flex h-7 w-7 shrink-0 items-center justify-center rounded-full";
  badge.style.background = `${k.color}33`; badge.style.color = k.color;
  badge.innerHTML = kindSvg(i.kind);
  const kind = document.createElement("span");
  kind.className = "flex-1 text-[11px] font-semibold text-ink";
  kind.textContent = k.label;
  const sev = document.createElement("span");
  sev.className = `mr-5 rounded-full border px-1.5 py-px text-[10px] font-semibold ${SEVERITY[i.severity]!.className}`;
  sev.textContent = SEVERITY[i.severity]!.label;
  head.append(badge, kind, sev);
  const title = document.createElement("div");
  title.className = "text-[13px] font-semibold text-ink";
  title.textContent = i.title;
  root.append(head, title);
  const info = incidentDetails(i);
  const text = (cls: string, value: string) => { const d = document.createElement("div"); d.className = cls; d.textContent = value; root.append(d); return d; };
  if (i.area && !info.summary && i.kind !== "WEATHER") text("mt-0.5 text-muted", i.area);
  if (info.summary) text("mt-1.5 text-ink", info.summary);
  if (info.meaning) text("mt-1.5 text-muted", info.meaning);
  if (info.facts.length) {
    const dl = document.createElement("dl");
    dl.className = "mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-lg bg-bg px-2.5 py-1.5";
    for (const f of info.facts) {
      const dt = document.createElement("dt"); dt.className = "text-faint"; dt.textContent = f.label;
      const dd = document.createElement("dd"); dd.className = "font-medium tabular-nums text-ink"; dd.textContent = f.value;
      dl.append(dt, dd);
    }
    root.append(dl);
  }
  if (info.body) {
    // The feed's full text, folded after a few lines when long.
    const long = info.body.length > 260;
    const d = text("mt-1.5 whitespace-pre-line text-muted", long ? `${info.body.slice(0, 240).trimEnd()}…` : info.body);
    if (long) {
      const more = document.createElement("button");
      more.type = "button"; more.className = "font-medium text-accent hover:underline";
      more.textContent = "Show full text";
      more.addEventListener("click", () => { d.textContent = info.body; more.remove(); });
      root.append(more);
    }
  }
  if (info.note) text("mt-1.5 text-[10.5px] text-faint", info.note);
  const meta = document.createElement("div");
  meta.className = "mt-1.5 text-faint";
  const when = i.updatedAt ?? i.startsAt ?? i.firstSeen;
  meta.textContent = `${i.publisher}${when ? ` · ${timeAgo(when, Date.now())}` : ""}${i.active ? "" : " · cleared"}`;
  root.append(meta);
  if (dist.length || onLocate) {
    const box = document.createElement("div");
    box.className = "mt-1.5 space-y-0.5";
    for (const d of dist) {
      const line = document.createElement("div");
      line.className = "font-medium tabular-nums text-ink";
      line.textContent = d.text;
      box.append(line);
    }
    if (dist.length) {
      const note = document.createElement("div");
      note.className = "text-[10.5px] text-faint";
      const driving = dist.some((d) => d.drive), straight = dist.some((d) => !d.drive);
      note.textContent = driving
        ? `Driving times from openrouteservice, without live traffic${straight ? "; others are straight-line" : ""}.`
        : "Straight-line distance, not driving distance.";
      box.append(note);
    }
    if (onLocate) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "font-medium text-accent hover:underline";
      b.textContent = "Show distance from my location";
      b.addEventListener("click", onLocate);
      box.append(b);
    }
    root.append(box);
  }
  const href = safeHref(i.url);
  if (href) {
    const a = document.createElement("a");
    a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer nofollow";
    a.className = "mt-1.5 inline-block text-accent hover:underline";
    a.textContent = "Official source ↗";
    root.append(a);
  }
  // Police and road incidents: link to the area's official X account, whose newest posts are at the top. A link to the
  // post about this incident would need X's paid API or scraping X, which its terms forbid, and most calls get no
  // post at all, so the account is shown only for the serious calls it usually posts about.
  const xWorthy = i.kind === "ROAD" || (i.kind === "POLICE" && i.severity >= 3);
  const accounts = xWorthy ? xAccountsAt(i.lat, i.lon, { kind: i.kind, title: i.title }) : [];
  if (accounts.length) {
    const row = document.createElement("div");
    row.className = "mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-1.5 text-faint";
    row.append(i.kind === "POLICE" ? "Major calls are posted on X by" : "Road updates on X:");
    for (const acc of accounts) {
      const x = document.createElement("a");
      x.href = xUrl(acc.handle); x.target = "_blank"; x.rel = "noopener noreferrer nofollow";
      x.title = `${acc.name} on X`;
      x.className = "font-medium text-ink hover:text-accent";
      x.textContent = `@${acc.handle}`;
      row.append(x);
    }
    root.append(row);
  }
  return root;
}

/*
 * Map or globe. The choice is remembered in this browser. Switching to the globe from close in zooms out far
 * enough to see it as a globe; MapLibre flattens it again on its own as you zoom in.
 */
const PROJECTION_KEY = "wnp.mapProjection";
type Projection = "mercator" | "globe";
const savedProjection = (): Projection => {
  try { return localStorage.getItem(PROJECTION_KEY) === "globe" ? "globe" : "mercator"; } catch { return "mercator"; }
};
const iconSvg = (globe: boolean) => renderToStaticMarkup(createElement(globe ? MapIcon : Globe2, { size: 17, strokeWidth: 1.9, "aria-hidden": true }));

class ProjectionControl implements maplibregl.IControl {
  private box?: HTMLDivElement;
  private map?: MLMap;
  onAdd(map: MLMap) {
    this.map = map;
    this.box = document.createElement("div");
    this.box.className = "maplibregl-ctrl maplibregl-ctrl-group";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "wnp-projection";
    btn.addEventListener("click", () => this.set(savedProjection() === "globe" ? "mercator" : "globe", true));
    this.box.appendChild(btn);
    this.paint();
    return this.box;
  }
  onRemove() { this.box?.remove(); this.map = undefined; }
  apply() { this.map?.setProjection({ type: savedProjection() }); this.paint(); }
  private set(p: Projection, animate: boolean) {
    try { localStorage.setItem(PROJECTION_KEY, p); } catch { /* storage disabled: still switch for now */ }
    this.map?.setProjection({ type: p });
    if (animate && p === "globe" && this.map && this.map.getZoom() > 1.8) this.map.easeTo({ zoom: 1.8, duration: 900 });
    this.paint();
  }
  private paint() {
    const btn = this.box?.querySelector("button");
    if (!btn) return;
    const globe = savedProjection() === "globe";
    btn.innerHTML = iconSvg(globe);
    btn.title = globe ? "Show as a flat map" : "Show as a globe";
    btn.setAttribute("aria-label", btn.title);
    btn.setAttribute("aria-pressed", String(globe));
  }
}

export default function LiveMap({ theme, incidents, offices, originId, place, selectedId, onSelect, onOffice, pickMode, onPick, focus, fitOffices, home }: {
  theme: "dark" | "light";
  incidents: Incident[];
  offices: Office[];
  /** Where to open when there are no saved locations (default: southern Canada). */
  home?: { center: [number, number]; zoom: number } | null;
  /** The saved location currently open in the panel: distances are measured from it first. */
  originId?: string | null;
  /** An address the reader searched for: shown as a pin, and distances are measured from it first. */
  place?: { lat: number; lon: number; name: string } | null;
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
  const popupRef = useRef<{ remove(): unknown; setDOMContent(el: HTMLElement): unknown } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const byId = useRef(new Map<string, Incident>());
  byId.current = new Map(incidents.map((i) => [i.id, i]));
  const cb = useRef({ onSelect, onPick, pickMode, onOffice });
  cb.current = { onSelect, onPick, pickMode, onOffice };

  const geoRef = useRef<maplibregl.GeolocateControl | null>(null);
  const youRef = useRef<{ lat: number; lon: number } | null>(null);
  const officesRef = useRef(offices);
  officesRef.current = offices;
  const originIdRef = useRef(originId);
  originIdRef.current = originId;
  const placeRef = useRef(place);
  placeRef.current = place;
  const openRef = useRef<{ i: Incident; at?: [number, number] } | null>(null);

  /** The open location if any, else the saved location nearest the incident, plus the visitor's position if known. */
  const originsFor = (i: Incident): Origin[] => {
    const out: Origin[] = [];
    const p = placeRef.current;
    if (p) out.push({ lat: p.lat, lon: p.lon, name: p.name });
    const list = officesRef.current;
    const open = list.find((o) => o.id === originIdRef.current);
    const nearest = open ?? [...list].sort((a, b) => distanceKm(a, i).km - distanceKm(b, i).km)[0];
    if (nearest) out.push({ lat: nearest.lat, lon: nearest.lon, name: nearest.name });
    if (youRef.current) out.push({ ...youRef.current, name: "you", you: true });
    return out;
  };

  /** Dotted line from the first origin to the incident (or the driving route once known), with the distance on it. */
  const drawDistance = (i: Incident | null, fit: boolean | "force", drive?: Drive | null) => {
    const map = mapRef.current;
    const line = map?.getSource("distance") as GeoJSONSource | undefined;
    const label = map?.getSource("distance-label") as GeoJSONSource | undefined;
    if (!map || !line || !label) return;
    const o = i ? originsFor(i)[0] : undefined;
    const d = i && o ? distanceKm(o, i) : null;
    if (!i || !o || !d || d.inside || d.km > 400) { line.setData(empty); label.setData(empty); return; }
    const coords: [number, number][] = drive?.line.length ? drive.line : [[o.lon, o.lat], [i.lon, i.lat]];
    const mid: [number, number] = drive?.line.length ? drive.line[Math.floor(drive.line.length / 2)] : [(o.lon + i.lon) / 2, (o.lat + i.lat) / 2];
    line.setData({ type: "FeatureCollection", features: [{ type: "Feature", properties: { kind: drive ? "route" : "straight" },
      geometry: { type: "LineString", coordinates: coords } }] });
    label.setData({ type: "FeatureCollection", features: [{ type: "Feature",
      properties: { text: drive ? `${fmtDuration(drive.seconds)} · ${fmtDistance(drive.meters / 1000)}` : fmtDistance(d.km) },
      geometry: { type: "Point", coordinates: mid } }] });
    if (fit) {
      const b = new maplibregl.LngLatBounds([o.lon, o.lat], [o.lon, o.lat]).extend([i.lon, i.lat]);
      for (const c of coords) b.extend(c);
      const view = map.getBounds();
      if (fit === "force" || !view.contains(b.getNorthEast()) || !view.contains(b.getSouthWest())) {
        map.fitBounds(b, { padding: { top: 140, bottom: 60, left: 60, right: 60 }, maxZoom: 15, duration: 800 });
      }
    }
  };

  const distanceLines = (i: Incident, drives: (Drive | null)[] = []) => originsFor(i).map((o, k) => {
    const d = distanceKm(o, i), r = drives[k];
    if (d.inside) return { text: `${o.you ? "You are" : `${o.name} is`} inside this area` };
    if (r) return { text: `${fmtDuration(r.seconds)} drive (${fmtDistance(r.meters / 1000)}) from ${o.name}`, drive: true };
    return { text: `${fmtDistance(d.km)} from ${o.name}` };
  });

  /** Ask for driving routes from each origin; when they arrive, update the open popup and the line in place. */
  const measureDriving = (i: Incident, locate?: () => void) => {
    if (drivingOff || isArea(i)) return;
    const origins = originsFor(i);
    const wanted = origins.map((o) => { const km = distanceKm(o, i).km; return km >= 0.05 && km <= DRIVE_MAX_KM; });
    if (!wanted.some(Boolean)) return;
    void Promise.all(origins.map((o, k) => (wanted[k] ? fetchDrive(o, i) : Promise.resolve(null)))).then((drives) => {
      const popup = popupRef.current;
      if (!popup || openRef.current?.i.id !== i.id || !drives.some(Boolean)) return;
      popup.setDOMContent(popupContent(i, distanceLines(i, drives), locate));
      drawDistance(i, true, drives[0]); // refits only if the road route runs off screen
    });
  };

  /** How much of the map the sheet covers, so the map can centre things in the part still showing. */
  const sheetOverlap = () => {
    const el = document.querySelector<HTMLElement>(".inc-sheet");
    const box = container.current?.getBoundingClientRect();
    if (!el || !box) return 0;
    const top = window.innerHeight - (parseFloat(el.style.bottom) || 0) - el.offsetHeight;
    return Math.max(0, Math.min(box.height * 0.7, box.bottom - top));
  };

  const openPopup = (i: Incident, at?: [number, number], fit: boolean | "force" = true) => {
    const map = mapRef.current;
    if (!map) return;
    // Detach before removing so the old popup's close handler doesn't clear the selection.
    const prev = popupRef.current;
    popupRef.current = null;
    prev?.remove();
    openRef.current = { i, at };
    const locate = !youRef.current && geoRef.current ? () => geoRef.current?.trigger() : undefined;
    const content = popupContent(i, distanceLines(i), locate);
    // Phones and tablets: a sheet from the bottom of the screen; the map keeps the incident in view above it.
    const sheet = sheetMode();
    const popup = sheet ? new IncidentSheet(content)
      : new maplibregl.Popup({ closeButton: true, closeOnClick: false, offset: 10, maxWidth: "320px" })
        .setLngLat(at ?? [i.lon, i.lat]).setDOMContent(content).addTo(map);
    popupRef.current = popup;
    popup.on("close", () => {
      if (popupRef.current !== popup) return;
      openRef.current = null;
      drawDistance(null, false);
      cb.current.onSelect(null);
      if (sheet) map.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 300 });
    });
    if (sheet) {
      map.setPadding({ top: 0, bottom: sheetOverlap(), left: 0, right: 0 });
      if (fit === true) map.easeTo({ center: at ?? [i.lon, i.lat], duration: 450 });
    }
    drawDistance(i, fit);
    measureDriving(i, locate);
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
        : home ? { center: home.center, zoom: home.zoom }
        : { bounds: CANADA_BOUNDS, fitBoundsOptions: { padding: 20 } }),
      maxZoom: 17,
      attributionControl: { compact: true, customAttribution: "Data: Toronto Police Service, Environment Canada, City of Toronto, Region of Waterloo, City of Cambridge, City of Brampton, DriveBC, Hydro-Québec (CC BY-NC 4.0), USGS, GDACS, BC Wildfire Service, Natural Resources Canada (CWFIS) · Driving routes: openrouteservice" },
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    const projection = new ProjectionControl();
    map.addControl(projection, "bottom-right");
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    const geo = new maplibregl.GeolocateControl({ trackUserLocation: false, showUserLocation: true, fitBoundsOptions: { maxZoom: 14 } });
    geoRef.current = geo;
    map.addControl(geo, "bottom-right");
    // Your position stays in this browser, except that a version rounded to about 100 m is sent to /api/route
    // (and on to openrouteservice) to work out driving times when that feature is switched on.
    geo.on("geolocate", (e: GeolocationPosition) => {
      youRef.current = { lat: e.coords.latitude, lon: e.coords.longitude };
      const open = openRef.current;
      if (open) openPopup(open.i, open.at, true);
    });
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    map.on("error", (e) => { if (!map.loaded() && /style|fetch/i.test(String(e.error?.message))) setFailed(true); });
    mapRef.current = map;

    map.on("load", () => {
      projection.apply();
      if (theme === "light") applyStreetColours(map);
      const officeStroke = theme === "dark" ? "#F3F4F6" : "#FFFFFF";
      const officeColor = "#E65127"; // Signal coral: saved locations are the reader's own markers
      map.addSource("areas", { type: "geojson", data: empty });
      map.addSource("lines", { type: "geojson", data: empty });
      map.addSource("points", { type: "geojson", data: empty, cluster: true, clusterMaxZoom: 11, clusterRadius: 38,
        clusterProperties: { maxSev: ["max", ["get", "severity"]] } });
      map.addSource("office-rings", { type: "geojson", data: empty });
      map.addSource("office-pins", { type: "geojson", data: empty });

      map.addLayer({ id: "area-fill", type: "fill", source: "areas",
        paint: { "fill-color": ["get", "fill"], "fill-opacity": ["match", ["get", "tier"], "warning", 0.24, "watch", 0.22, "advisory", 0.14, "statement", 0.1,
          ["match", ["get", "severity"], 4, 0.22, 3, 0.14, 0.07]] } });
      map.addLayer({ id: "area-line", type: "line", source: "areas",
        paint: { "line-color": ["get", "fill"], "line-width": ["match", ["get", "tier"], "warning", 1.8, "watch", 1.4, ["match", ["get", "severity"], 4, 1.6, 3, 1.1, 0.6]],
          "line-opacity": 0.85 } });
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

      map.addSource("distance", { type: "geojson", data: empty });
      map.addSource("distance-label", { type: "geojson", data: empty });
      map.addLayer({ id: "distance-casing", type: "line", source: "distance", layout: { "line-cap": "round" },
        paint: { "line-color": theme === "dark" ? "#11151C" : "#FFFFFF", "line-width": 6, "line-opacity": 0.9 } });
      map.addLayer({ id: "distance-line", type: "line", source: "distance", layout: { "line-cap": "round" },
        filter: ["!=", ["get", "kind"], "route"],
        paint: { "line-color": ROUTE[theme], "line-width": 3.5, "line-dasharray": [0.2, 2] } });
      map.addLayer({ id: "route-line", type: "line", source: "distance", layout: { "line-cap": "round", "line-join": "round" },
        filter: ["==", ["get", "kind"], "route"],
        paint: { "line-color": ROUTE[theme], "line-width": 4.5, "line-opacity": 0.9 } });
      map.addLayer({ id: "distance-label", type: "symbol", source: "distance-label",
        layout: { "text-field": ["get", "text"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": ROUTE[theme], "text-halo-color": theme === "dark" ? "#11151C" : "#FFFFFF", "text-halo-width": 2.5 } });

      map.addSource("place", { type: "geojson", data: empty });
      map.addLayer({ id: "place-pin", type: "circle", source: "place",
        paint: { "circle-color": "#D93025", "circle-radius": 8, "circle-stroke-color": "#FFFFFF", "circle-stroke-width": 3 } });
      map.addLayer({ id: "place-label", type: "symbol", source: "place",
        layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Bold"], "text-size": 12, "text-offset": [0, 1.4], "text-anchor": "top", "text-max-width": 14 },
        paint: { "text-color": theme === "dark" ? "#F3F4F6" : "#202124", "text-halo-color": theme === "dark" ? "#11151C" : "#FFFFFF", "text-halo-width": 2 } });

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

  // Saved locations or the open one changed: re-measure the open incident.
  useEffect(() => {
    const open = openRef.current;
    if (ready && open) openPopup(open.i, open.at, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, offices, originId]);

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
    // A point incident with somewhere to measure from: frame both ends of the distance line.
    const o = i && !focus.radiusKm && !isArea(i) ? originsFor(i)[0] : undefined;
    if (i && o && distanceKm(o, i).km <= 400) { openPopup(i, undefined, "force"); return; }
    if (i && sheetMode()) openPopup(i, undefined, false);
    if (focus.radiusKm) {
      const dLat = focus.radiusKm / 110.57, dLon = focus.radiusKm / (111.32 * Math.cos((focus.lat * Math.PI) / 180));
      map.fitBounds([[focus.lon - dLon, focus.lat - dLat], [focus.lon + dLon, focus.lat + dLat]], { padding: 40, duration: 900 });
    } else if (i?.bbox && isArea(i)) {
      map.fitBounds([[i.bbox[0], i.bbox[1]], [i.bbox[2], i.bbox[3]]], { padding: 60, maxZoom: 9, duration: 900 });
    } else {
      map.flyTo({ center: [focus.lon, focus.lat], zoom: Math.max(map.getZoom(), focus.zoom ?? 13), duration: 900 });
    }
    if (i && !sheetMode()) openPopup(i, undefined, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, focus?.nonce]);

  // A searched place: pin it, fly there, and re-measure an open popup from it.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("place") as GeoJSONSource | undefined)?.setData(place ? { type: "FeatureCollection", features: [{ type: "Feature",
      properties: { name: place.name }, geometry: { type: "Point", coordinates: [place.lon, place.lat] } }] } : empty);
    const open = openRef.current;
    if (place) {
      if (open) openPopup(open.i, open.at, "force");
      else map.flyTo({ center: [place.lon, place.lat], zoom: Math.max(map.getZoom(), 14), duration: 900 });
    } else if (open) openPopup(open.i, open.at, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, place?.lat, place?.lon]);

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
