"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { PURPLE_STATIONS, AQUA_STATIONS, PINK_STATIONS, LINE_META, PUNE_CENTER } from "@/lib/metro-data";

export interface MapMarker {
  lat: number;
  lng: number;
  label?: string;
  color?: string;
  popup?: string;
  size?: number;
  pulse?: boolean;
  icon?: string;
}
export interface MapLine {
  coords: [number, number][];
  color: string;
  weight?: number;
  dashed?: boolean;
  opacity?: number;
}
export interface MapCircle {
  lat: number;
  lng: number;
  radius: number;
  color: string;
  label?: string;
}
export type NasaLayer = "none" | "truecolor" | "citylights" | "nightlights";
export type BaseStyle = "dark" | "streets" | "satellite";

interface Props {
  center?: [number, number];
  zoom?: number;
  height?: number | string;
  markers?: MapMarker[];
  lines?: MapLine[];
  circles?: MapCircle[];
  showMetro?: boolean;
  showPink?: boolean;
  nasaLayer?: NasaLayer;
  defaultBase?: BaseStyle;
  onClick?: (lat: number, lng: number) => void;
  fit?: boolean;
  className?: string;
}

function escapeHtml(v: string) {
  return v
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Popups are written as small HTML snippets (<b>, <i>, <br/>) that interpolate user-submitted
 * text (report titles, descriptions, names). Escape everything, then re-allow only those tags,
 * so a malicious report can never inject script or attributes.
 */
function safePopup(html: string) {
  return escapeHtml(html)
    .replace(/&lt;(\/?)(b|i)&gt;/g, "<$1$2>")
    .replace(/&lt;br\s*\/?&gt;/g, "<br/>");
}

function gibsDate(daysAgo = 2) {
  const d = new Date(Date.now() - daysAgo * 86400000);
  return d.toISOString().slice(0, 10);
}

export default function PuneMap({
  center = PUNE_CENTER,
  zoom = 12,
  height = 420,
  markers = [],
  lines = [],
  circles = [],
  showMetro = true,
  showPink = false,
  nasaLayer = "none",
  defaultBase = "dark",
  onClick,
  fit = false,
  className = "",
}: Props) {
  const [baseStyle, setBaseStyle] = useState<BaseStyle>(defaultBase);
  const [mapReady, setMapReady] = useState(false);

  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const LRef = useRef<typeof Leaflet | null>(null);
  const baseLayersRef = useRef<Leaflet.TileLayer[]>([]);
  const overlay = useRef<Leaflet.LayerGroup | null>(null);
  const nasaRef = useRef<Leaflet.TileLayer | null>(null);
  const metroRef = useRef<Leaflet.LayerGroup | null>(null);
  const clickRef = useRef(onClick);
  const drawRef = useRef<() => void>(() => {});
  const lastFit = useRef("");
  const initialCenter = useRef(center);
  const initialZoom = useRef(zoom);

  useEffect(() => {
    clickRef.current = onClick;
  }, [onClick]);

  const applyBaseLayers = (L: typeof Leaflet, map: Leaflet.Map, style: BaseStyle) => {
    for (const layer of baseLayersRef.current) {
      map.removeLayer(layer);
    }
    baseLayersRef.current = [];

    if (style === "streets") {
      const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxNativeZoom: 19,
        maxZoom: 19,
      }).addTo(map);
      baseLayersRef.current.push(osm);
      return;
    }

    if (style === "satellite") {
      const sat = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics",
          maxNativeZoom: 18,
          maxZoom: 19,
        },
      ).addTo(map);
      const ref = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
        {
          pane: "labelsPane",
          maxNativeZoom: 16,
          maxZoom: 19,
          opacity: 0.9,
        },
      ).addTo(map);
      baseLayersRef.current.push(sat, ref);
      return;
    }

    // Default: crisp dark canvas with reference labels, no API key required
    const darkBase = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: '&copy; <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, OpenStreetMap',
        maxNativeZoom: 16,
        maxZoom: 19,
      },
    );
    const darkRef = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      {
        pane: "labelsPane",
        maxNativeZoom: 16,
        maxZoom: 19,
      },
    );
    let fellBack = false;
    darkBase.on("tileerror", () => {
      if (fellBack || !mapRef.current) return;
      fellBack = true;
      applyBaseLayers(L, map, "streets");
    });
    darkBase.addTo(map);
    darkRef.addTo(map);
    baseLayersRef.current.push(darkBase, darkRef);
  };

  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current || mapRef.current) return;
      LRef.current = L;

      const map = L.map(el.current, {
        center: initialCenter.current,
        zoom: initialZoom.current,
        zoomControl: true,
        attributionControl: true,
        scrollWheelZoom: true,
      });

      map.createPane("nasaPane").style.zIndex = "250";
      map.createPane("labelsPane").style.zIndex = "300";
      map.getPane("labelsPane")!.style.pointerEvents = "none";

      applyBaseLayers(L, map, baseStyle);

      overlay.current = L.layerGroup().addTo(map);
      metroRef.current = L.layerGroup().addTo(map);
      map.on("click", (e: Leaflet.LeafletMouseEvent) => clickRef.current?.(e.latlng.lat, e.latlng.lng));
      mapRef.current = map;
      setMapReady(true);

      // Keep Leaflet synchronized when parent containers animate or resize
      ro = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      ro.observe(el.current);
      setTimeout(() => map.invalidateSize({ animate: false }), 80);
      drawRef.current();
    })();

    return () => {
      cancelled = true;
      ro?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      baseLayersRef.current = [];
      nasaRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!LRef.current || !mapRef.current) return;
    applyBaseLayers(LRef.current, mapRef.current, baseStyle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseStyle]);

  const draw = () => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    // Metro network
    metroRef.current?.clearLayers();
    if (showMetro && metroRef.current) {
      const lineSets = [
        { st: PURPLE_STATIONS, meta: LINE_META.purple },
        { st: AQUA_STATIONS, meta: LINE_META.aqua },
        ...(showPink ? [{ st: PINK_STATIONS, meta: LINE_META.pink }] : []),
      ];
      for (const { st, meta } of lineSets) {
        L.polyline(
          st.map((s) => [s.lat, s.lng] as [number, number]),
          {
            color: meta.color,
            weight: 4.5,
            opacity: 0.9,
            dashArray: meta === LINE_META.pink ? "6 8" : undefined,
          },
        ).addTo(metroRef.current);
        for (const s of st) {
          L.circleMarker([s.lat, s.lng], {
            radius: s.interchange ? 7 : 4.5,
            color: "#ffffff",
            weight: 1.75,
            fillColor: s.interchange ? "#fbbf24" : meta.color,
            fillOpacity: 1,
          })
            .bindTooltip(`${s.name}${s.underground ? " (UG)" : ""}`, {
              direction: "top",
              offset: [0, -6],
              className: "pm-tip",
            })
            .addTo(metroRef.current);
        }
      }
    }

    // Overlays
    overlay.current?.clearLayers();
    const og = overlay.current!;
    for (const c of circles) {
      L.circle([c.lat, c.lng], {
        radius: c.radius,
        color: c.color,
        weight: 1.25,
        fillColor: c.color,
        fillOpacity: 0.08,
        dashArray: "4 6",
      }).addTo(og);
    }
    for (const ln of lines) {
      L.polyline(ln.coords, {
        color: ln.color,
        weight: ln.weight ?? 5,
        opacity: ln.opacity ?? 0.92,
        dashArray: ln.dashed ? "8 10" : undefined,
        lineCap: "round",
      }).addTo(og);
    }

    const bounds: [number, number][] = [];
    for (const m of markers) {
      const size = m.size ?? 16;
      const color = /^#[0-9a-fA-F]{3,8}$/.test(m.color ?? "") ? (m.color as string) : "#38bdf8";
      const html = `<div style="position:relative;width:${size}px;height:${size}px;">
        ${m.pulse ? `<span style="position:absolute;inset:-6px;border-radius:999px;background:${color};opacity:.35;animation:pulse-ring 1.6s ease-out infinite"></span>` : ""}
        <span style="position:absolute;inset:0;border-radius:999px;background:${color};border:2px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;font-size:${Math.max(8, size - 7)}px">${escapeHtml(m.icon ?? "")}</span>
        ${m.label ? `<span style="position:absolute;left:${size + 6}px;top:-2px;white-space:nowrap;font:600 11px Inter,sans-serif;color:#f8fafc;background:rgba(9,13,22,.82);border:1px solid rgba(255,255,255,.14);padding:2px 7px;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,0.4)">${escapeHtml(m.label)}</span>` : ""}
      </div>`;
      const mk = L.marker([m.lat, m.lng], {
        icon: L.divIcon({
          html,
          className: "pm-marker",
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        }),
      }).addTo(og);
      if (m.popup) mk.bindPopup(safePopup(m.popup));
      bounds.push([m.lat, m.lng]);
    }
    for (const ln of lines) bounds.push(...ln.coords);

    const sig = fit ? JSON.stringify(bounds.map(([a, b]) => [Math.round(a * 1e4), Math.round(b * 1e4)])) : "";
    if (fit && sig !== lastFit.current) {
      lastFit.current = sig;
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
      else if (bounds.length === 1) map.setView(bounds[0], 14);
    }

    // NASA GIBS overlay
    if (nasaRef.current) {
      map.removeLayer(nasaRef.current);
      nasaRef.current = null;
    }
    if (nasaLayer !== "none") {
      const url =
        nasaLayer === "truecolor"
          ? `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${gibsDate(2)}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`
          : nasaLayer === "citylights"
            ? "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_CityLights_2012/default/2012-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg"
            : `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance/default/${gibsDate(2)}/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png`;
      nasaRef.current = L.tileLayer(url, {
        pane: "nasaPane",
        attribution: "Imagery &copy; NASA GIBS / Worldview",
        maxNativeZoom: nasaLayer === "truecolor" ? 9 : 8,
        maxZoom: 19,
        opacity: 0.65,
      }).addTo(map);
    }
  };

  useEffect(() => {
    drawRef.current = draw;
  });

  const markersKey = JSON.stringify(markers);
  const linesKey = JSON.stringify(lines);
  const circlesKey = JSON.stringify(circles);
  useEffect(() => {
    drawRef.current();
  }, [markersKey, linesKey, circlesKey, showMetro, showPink, nasaLayer, fit]);

  const centerLat = center[0];
  const centerLng = center[1];
  useEffect(() => {
    if (mapRef.current && !fit) mapRef.current.setView([centerLat, centerLng], zoom);
  }, [centerLat, centerLng, zoom, fit]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0b1020] ${className}`}
      style={{ height }}
    >
      <div ref={el} className="h-full w-full" />
      <div className="absolute right-3 top-3 z-[401] flex items-center gap-0.5 rounded-lg border border-white/15 bg-[#090d16]/85 p-0.5 text-[11px] font-medium backdrop-blur-md shadow-lg">
        {(
          [
            { id: "dark", label: "Dark" },
            { id: "streets", label: "Streets" },
            { id: "satellite", label: "Satellite" },
          ] as { id: BaseStyle; label: string }[]
        ).map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setBaseStyle(b.id)}
            className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
              baseStyle === b.id ? "bg-white/15 text-white" : "text-white/55 hover:text-white"
            }`}
          >
            {b.label}
          </button>
        ))}
      </div>
      {!mapReady && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0b1020] text-xs text-white/50">
          Loading map…
        </div>
      )}
    </div>
  );
}
