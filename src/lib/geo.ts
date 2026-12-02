import { ALL_STATIONS, PLACES, type Place } from "./metro-data";

export type LatLng = [number, number];

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const la1 = (a[0] * Math.PI) / 180;
  const la2 = (b[0] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export async function fetchWithTimeout(url: string, ms = 5000, init?: RequestInit) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store" });
  } finally {
    clearTimeout(t);
  }
}

export interface RoadRoute {
  distanceKm: number;
  durationMin: number;
  geometry: LatLng[];
  source: "osrm" | "estimate";
}

const OSRM_ENDPOINTS: Record<"driving" | "foot" | "bike", string> = {
  driving: "https://router.project-osrm.org/route/v1/driving",
  foot: "https://routing.openstreetmap.de/routed-foot/route/v1/driving",
  bike: "https://routing.openstreetmap.de/routed-bike/route/v1/driving",
};

const PROFILE_SPEED_KMPH = { driving: 22, foot: 4.8, bike: 13 };

/** Real road routing via OSRM (OpenStreetMap). Falls back to a calibrated straight-line estimate. */
export async function roadRoute(
  from: LatLng,
  to: LatLng,
  profile: "driving" | "foot" | "bike",
): Promise<RoadRoute> {
  const url = `${OSRM_ENDPOINTS[profile]}/${from[1]},${from[0]};${to[1]},${to[0]}?overview=simplified&geometries=geojson&alternatives=false`;
  try {
    const res = await fetchWithTimeout(url, 5000, {
      headers: { "User-Agent": "PuneMove-UrbanMobility/1.0 (hackathon)" },
    });
    if (res.ok) {
      const json = (await res.json()) as {
        code: string;
        routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
      };
      const r = json.routes?.[0];
      if (json.code === "Ok" && r) {
        return {
          distanceKm: r.distance / 1000,
          durationMin: r.duration / 60,
          geometry: r.geometry.coordinates.map(([lng, lat]) => [lat, lng] as LatLng),
          source: "osrm",
        };
      }
    }
  } catch {
    // fall through to estimate
  }
  const straight = haversineKm(from, to);
  const distanceKm = straight * 1.32; // urban detour factor
  return {
    distanceKm,
    durationMin: (distanceKm / PROFILE_SPEED_KMPH[profile]) * 60,
    geometry: [from, to],
    source: "estimate",
  };
}

export interface GeoResult {
  name: string;
  lat: number;
  lng: number;
  area: string;
  source: "local" | "metro" | "osm";
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9\u0900-\u097F ]/g, " ").replace(/\s+/g, " ").trim();
}

export function localSearch(q: string, limit = 8): GeoResult[] {
  const n = norm(q);
  if (!n) return [];
  const words = n.split(" ");
  const score = (name: string, area: string) => {
    const hay = norm(`${name} ${area}`);
    if (hay.startsWith(n)) return 3;
    if (hay.includes(n)) return 2;
    if (words.every((w) => hay.includes(w))) return 1;
    return 0;
  };
  const out: (GeoResult & { s: number })[] = [];
  for (const st of ALL_STATIONS) {
    const s = score(st.name, "metro station");
    if (s) out.push({ name: `${st.name} Metro Station`, lat: st.lat, lng: st.lng, area: `${st.line === "purple" ? "Purple" : "Aqua"} Line`, source: "metro", s });
  }
  for (const p of PLACES) {
    const s = score(p.name, p.area);
    if (s) out.push({ name: p.name, lat: p.lat, lng: p.lng, area: p.area, source: "local", s });
  }
  const seen = new Set<string>();
  return out
    .sort((a, b) => b.s - a.s)
    .filter((r) => {
      const k = r.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, limit)
    .map(({ s: _s, ...r }) => r);
}

/** Geocode free text, Pune-bounded, using the local gazetteer first and OSM Nominatim as fallback. */
export async function geocode(q: string): Promise<GeoResult | null> {
  const coord = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (coord) {
    return { name: `${coord[1]}, ${coord[2]}`, lat: parseFloat(coord[1]), lng: parseFloat(coord[2]), area: "Pinned location", source: "local" };
  }
  const local = localSearch(q, 1);
  if (local[0]) return local[0];
  const osm = await osmSearch(q, 1);
  return osm[0] ?? null;
}

export async function osmSearch(q: string, limit = 5): Promise<GeoResult[]> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=${limit}&countrycodes=in&bounded=1&viewbox=73.55,18.80,74.15,18.35&q=${encodeURIComponent(q + " Pune")}`;
    const res = await fetchWithTimeout(url, 5000, {
      headers: { "User-Agent": "PuneMove-UrbanMobility/1.0 (hackathon demo)", "Accept-Language": "en" },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { display_name: string; lat: string; lon: string; name?: string }[];
    return json.map((r) => ({
      name: r.name || r.display_name.split(",")[0],
      area: r.display_name.split(",").slice(1, 3).join(",").trim() || "Pune",
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      source: "osm" as const,
    }));
  } catch {
    return [];
  }
}

export function nearestPlace(p: LatLng): Place | null {
  let best: Place | null = null;
  let bestD = Infinity;
  for (const pl of PLACES) {
    const d = haversineKm(p, [pl.lat, pl.lng]);
    if (d < bestD) {
      bestD = d;
      best = pl;
    }
  }
  return best;
}
