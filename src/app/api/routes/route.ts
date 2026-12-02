import { NextResponse } from "next/server";
import { geocode, localSearch, osmSearch } from "@/lib/geo";
import { planRoutes, lastMileOptions, nearestStations } from "@/lib/routing";
import { getLiveSnapshot } from "@/lib/live";
import { istNow } from "@/lib/time";
import { clientIp, jsonError, rateLimit, readJson, requireUser, str, validLat, validLng } from "@/lib/http";

export const dynamic = "force-dynamic";

/** GET /api/routes?q=...  → destination search suggestions (local gazetteer + OSM Nominatim). */
export async function GET(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const q = (new URL(req.url).searchParams.get("q")?.trim() ?? "").slice(0, 100);
  if (q.length < 2) return NextResponse.json({ results: [] });
  const local = localSearch(q, 6);
  const osm = local.length >= 4 ? [] : await osmSearch(q, 4);
  const seen = new Set<string>();
  const results = [...local, ...osm].filter((r) => {
    const k = r.name.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return NextResponse.json({ results });
}

/** POST /api/routes { from, to, hour? } → multi-modal comparison. */
export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  // Route planning fans out to OSRM / Nominatim: keep one account from hammering those free services.
  if (!rateLimit(`routes:${auth.user.id}:${clientIp(req)}`, 40, 60_000)) return jsonError("Too many route requests. Please wait a minute.", 429);

  try {
    const body = await readJson(req);
    if (!body) return jsonError("Invalid request.", 400);
    const fromText = str(body.from, 120);
    const toText = str(body.to, 120);
    const pair = (v: unknown): [number, number] | null => (Array.isArray(v) && v.length === 2 && validLat(v[0]) && validLng(v[1]) ? [v[0], v[1]] : null);
    const fromCoords = pair(body.fromCoords);
    const toCoords = pair(body.toCoords);
    if (!fromCoords && !fromText) return jsonError("Enter a starting point.", 400);
    if (!toCoords && !toText) return jsonError("Enter a destination.", 400);

    const [from, to] = await Promise.all([
      fromCoords ? Promise.resolve({ name: fromText || "Pinned origin", lat: fromCoords[0], lng: fromCoords[1], area: "Pinned", source: "local" as const }) : geocode(fromText),
      toCoords ? Promise.resolve({ name: toText || "Pinned destination", lat: toCoords[0], lng: toCoords[1], area: "Pinned", source: "local" as const }) : geocode(toText),
    ]);
    if (!from || !validLat(from.lat) || !validLng(from.lng)) return jsonError(`Could not find origin "${fromText}". Try a landmark, area or metro station.`, 404);
    if (!to || !validLat(to.lat) || !validLng(to.lng)) return jsonError(`Could not find destination "${toText}". Try a landmark, area or metro station.`, 404);

    const live = await getLiveSnapshot().catch(() => null);
    const reportBoost: Record<string, number> = {};
    for (const s of live?.crowd.stations ?? []) if (s.reportsNearby) reportBoost[s.id] = s.reportsNearby * 0.15;
    const hour = typeof body.hour === "number" && Number.isFinite(body.hour) && body.hour >= 0 && body.hour < 24 ? Math.floor(body.hour) : undefined;
    const options = await planRoutes(from, to, { hour, rainMm: live?.weather?.precipitation ?? 0, reportBoost });

    const h = Math.floor(hour ?? live?.istHour ?? istNow().hour);
    const destStation = nearestStations([to.lat, to.lng], 1)[0];
    const lastMile = destStation ? { station: destStation.station, km: Math.round(destStation.km * 1.25 * 10) / 10, options: lastMileOptions(destStation.km * 1.25, h) } : null;

    return NextResponse.json({
      from,
      to,
      hour: h,
      trafficFactor: live?.traffic.factor ?? 1,
      weather: live?.weather ? { description: live.weather.description, precipitation: live.weather.precipitation, temp: live.weather.temp } : null,
      options,
      lastMile,
    });
  } catch (e) {
    console.error("Route planning failed", e);
    return jsonError("Route planning failed. Please try again in a moment.", 500);
  }
}
