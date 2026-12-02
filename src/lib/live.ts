import { db } from "@/db";
import { disruptions, reports } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { fetchWithTimeout, haversineKm } from "./geo";
import {
  ALL_STATIONS,
  CORRIDORS,
  PUNE_CENTER,
  METRO_FACTS,
  isPeakHour,
  type Station,
} from "./metro-data";
import { congestionIndex, trafficFactor, stationCrowdScore, crowdFromScore, type CrowdLevel } from "./routing";
import { istNow } from "./time";

export interface LiveWeather {
  temp: number;
  humidity: number;
  rain: number;
  precipitation: number;
  code: number;
  description: string;
  wind: number;
  visibilityKm: number | null;
  hourly: { time: string; precipProb: number; precip: number; temp: number }[];
  source: string;
}
export interface LiveAir {
  aqi: number;
  pm25: number;
  pm10: number;
  category: string;
  source: string;
}
export interface LiveFlood {
  dischargeToday: number;
  dischargeMax3d: number;
  risk: "Low" | "Medium" | "High";
  source: string;
}
export interface NasaEvent {
  id: string;
  title: string;
  category: string;
  date: string;
  lat: number;
  lng: number;
  link: string;
  distanceKm: number;
}
export interface CorridorStatus {
  id: string;
  name: string;
  index: number;
  level: CrowdLevel;
  delayMin: number;
  from: [number, number];
  to: [number, number];
  reportsNearby: number;
}
export interface StationCrowd {
  id: string;
  name: string;
  line: string;
  lat: number;
  lng: number;
  score: number;
  level: CrowdLevel;
  reportsNearby: number;
}

export interface LiveSnapshot {
  updatedAt: string;
  istHour: number;
  isPeak: boolean;
  metroOpen: boolean;
  weather: LiveWeather | null;
  air: LiveAir | null;
  flood: LiveFlood | null;
  nasaEvents: NasaEvent[];
  traffic: {
    index: number;
    factor: number;
    label: CrowdLevel;
    hourly: { hour: number; index: number }[];
    corridors: CorridorStatus[];
    methodology: string;
  };
  crowd: { stations: StationCrowd[]; hourly: { hour: number; purple: number; aqua: number }[] };
  disruptions: (typeof disruptions.$inferSelect)[];
  reports: (typeof reports.$inferSelect)[];
  bestRoutes: { title: string; detail: string; mode: string; tag: string }[];
  alerts: { kind: string; title: string; detail: string; severity: "low" | "medium" | "high"; source: string }[];
}

const WMO: Record<number, string> = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Rime fog",
  51: "Light drizzle", 53: "Drizzle", 55: "Dense drizzle", 61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
  80: "Rain showers", 81: "Moderate showers", 82: "Violent showers", 95: "Thunderstorm", 96: "Thunderstorm w/ hail", 99: "Severe thunderstorm",
};

async function getWeather(): Promise<LiveWeather | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${PUNE_CENTER[0]}&longitude=${PUNE_CENTER[1]}&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m,visibility&hourly=precipitation_probability,precipitation,temperature_2m&forecast_days=1&timezone=Asia%2FKolkata`;
    const res = await fetchWithTimeout(url, 5000);
    if (!res.ok) return null;
    const j = await res.json();
    const c = j.current;
    const hourly = (j.hourly?.time as string[]).map((t, i) => ({
      time: t.slice(11, 16),
      precipProb: j.hourly.precipitation_probability[i] ?? 0,
      precip: j.hourly.precipitation[i] ?? 0,
      temp: j.hourly.temperature_2m[i] ?? 0,
    }));
    return {
      temp: c.temperature_2m,
      humidity: c.relative_humidity_2m,
      rain: c.rain ?? 0,
      precipitation: c.precipitation ?? 0,
      code: c.weather_code,
      description: WMO[c.weather_code] ?? "—",
      wind: c.wind_speed_10m,
      visibilityKm: typeof c.visibility === "number" ? Math.round(c.visibility / 100) / 10 : null,
      hourly,
      source: "Open-Meteo (live)",
    };
  } catch {
    return null;
  }
}

async function getAir(): Promise<LiveAir | null> {
  try {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${PUNE_CENTER[0]}&longitude=${PUNE_CENTER[1]}&current=us_aqi,pm2_5,pm10&timezone=Asia%2FKolkata`;
    const res = await fetchWithTimeout(url, 5000);
    if (!res.ok) return null;
    const j = await res.json();
    const aqi = Math.round(j.current.us_aqi ?? 0);
    const category = aqi <= 50 ? "Good" : aqi <= 100 ? "Moderate" : aqi <= 150 ? "Unhealthy for sensitive groups" : aqi <= 200 ? "Unhealthy" : "Very unhealthy";
    return { aqi, pm25: Math.round(j.current.pm2_5 ?? 0), pm10: Math.round(j.current.pm10 ?? 0), category, source: "Open-Meteo Air Quality (CAMS)" };
  } catch {
    return null;
  }
}

async function getFlood(): Promise<LiveFlood | null> {
  try {
    const url = `https://flood-api.open-meteo.com/v1/flood?latitude=${PUNE_CENTER[0]}&longitude=${PUNE_CENTER[1]}&daily=river_discharge&forecast_days=3`;
    const res = await fetchWithTimeout(url, 5000);
    if (!res.ok) return null;
    const j = await res.json();
    const arr: number[] = (j.daily?.river_discharge ?? []).map((v: number | null) => v ?? 0);
    if (!arr.length) return null;
    const today = arr[0];
    const max = Math.max(...arr);
    const risk: LiveFlood["risk"] = max > 400 ? "High" : max > 120 ? "Medium" : "Low";
    return { dischargeToday: Math.round(today), dischargeMax3d: Math.round(max), risk, source: "Open-Meteo Flood API (GloFAS, Mutha–Mula basin)" };
  } catch {
    return null;
  }
}

async function getNasaEvents(): Promise<NasaEvent[]> {
  try {
    const key = process.env.NASA_API_KEY || "DEMO_KEY";
    const url = `https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=50&bbox=70,22,77,15&api_key=${encodeURIComponent(key)}`;
    const res = await fetchWithTimeout(url, 6000);
    if (!res.ok) return [];
    const j = await res.json();
    const out: NasaEvent[] = [];
    for (const ev of j.events ?? []) {
      const g = ev.geometry?.[ev.geometry.length - 1];
      if (!g || g.type !== "Point") continue;
      const [lng, lat] = g.coordinates;
      out.push({
        id: ev.id,
        title: ev.title,
        category: ev.categories?.[0]?.title ?? "Event",
        date: g.date,
        lat,
        lng,
        link: ev.link,
        distanceKm: Math.round(haversineKm(PUNE_CENTER, [lat, lng])),
      });
    }
    return out.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 8);
  } catch {
    return [];
  }
}

const SEED_DISRUPTIONS = [
  { kind: "construction", title: "Metro Line 3 integration works near Shivajinagar / District Court", description: "Lane restrictions on Ganeshkhind Road & near District Court for Line 3 footbridge works. Expect slow traffic in evening peak.", severity: "medium", area: "Shivajinagar", mode: "road", lat: 18.5316, lng: 73.8471, source: "Seeded demo (verify locally)" },
  { kind: "event", title: "Weekend market crowding – Tulshibaug / Mandai", description: "Heavy footfall around Mandai & Budhwar Peth metro stations on weekends and festival days.", severity: "low", area: "Mandai", mode: "metro", lat: 18.5116, lng: 73.8568, source: "Seeded demo (verify locally)" },
  { kind: "construction", title: "Chandani Chowk – Paud Road service road works", description: "Intermittent closures of service roads near Chandani Chowk interchange.", severity: "medium", area: "Bavdhan", mode: "road", lat: 18.5075, lng: 73.778, source: "Seeded demo (verify locally)" },
  { kind: "transit", title: "PMPML feeder frequency reduced after 21:30", description: "Feeder buses from Ramwadi & Swargate metro stations run less frequently late evening; plan last-mile ahead.", severity: "low", area: "Ramwadi / Swargate", mode: "bus", lat: 18.5557, lng: 73.9084, source: "Seeded demo (verify locally)" },
];

let seeding: Promise<void> | null = null;
function ensureSeed() {
  // Concurrent first requests must not seed twice.
  seeding ??= seedIfEmpty().finally(() => {
    seeding = null;
  });
  return seeding;
}

async function seedIfEmpty() {
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(disruptions);
  if (Number(count) === 0) {
    await db.insert(disruptions).values(SEED_DISRUPTIONS);
  }
  const [{ rc }] = await db.select({ rc: sql<number>`count(*)::int` }).from(reports);
  if (Number(rc) === 0) {
    await db.insert(reports).values([
      { reporter: "Citizen", type: "overcrowding", title: "Very crowded platform at Civil Court in evening", description: "Interchange crowd 6–8 pm, hard to board towards Swargate.", lat: 18.5272, lng: 73.8531, area: "Civil Court", severity: "medium", upvotes: 14 },
      { reporter: "Citizen", type: "broken_streetlight", title: "Streetlights out on approach to Nal Stop station", description: "Two poles dark on Karve Road footpath near the station stairs.", lat: 18.5097, lng: 73.8302, area: "Nal Stop", severity: "medium", upvotes: 9 },
      { reporter: "Citizen", type: "blocked_footpath", title: "Footpath blocked by parked two-wheelers near Pune Station", description: "Pedestrians forced onto road at Sassoon Road exit.", lat: 18.529, lng: 73.8715, area: "Pune Railway Station", severity: "medium", upvotes: 21 },
      { reporter: "Citizen", type: "broken_road", title: "Potholes on Nagar Road near Kalyani Nagar", description: "Right lane towards Kharadi has deep potholes after rain.", lat: 18.5493, lng: 73.9001, area: "Kalyani Nagar", severity: "high", upvotes: 32 },
      { reporter: "Citizen", type: "missing_bus", title: "PMPML route from Hinjawadi Ph-1 irregular at 9 am", description: "Waited 25 min; no bus to Shivajinagar.", lat: 18.5912, lng: 73.7389, area: "Hinjawadi", severity: "medium", upvotes: 17 },
      { reporter: "Citizen", type: "waterlogging", title: "Waterlogging under Khadki railway bridge", description: "Knee-deep water after heavy rain; two-wheelers stalling.", lat: 18.5634, lng: 73.8428, area: "Khadki", severity: "high", upvotes: 11 },
    ]);
  }
}

let cache: { at: number; data: LiveSnapshot } | null = null;

export async function getLiveSnapshot(force = false): Promise<LiveSnapshot> {
  if (!force && cache && Date.now() - cache.at < 60_000) return cache.data;
  await ensureSeed().catch(() => {});

  const [weather, air, flood, nasaEvents, dbDisruptions, dbReports] = await Promise.all([
    getWeather(),
    getAir(),
    getFlood(),
    getNasaEvents(),
    db.select().from(disruptions).where(eq(disruptions.active, true)).orderBy(desc(disruptions.createdAt)).limit(20),
    db.select().from(reports).orderBy(desc(reports.createdAt)).limit(40),
  ]);

  const now = new Date();
  const istHour = istNow(now).hour;
  const h = Math.floor(istHour);
  const rain = weather?.precipitation ?? 0;
  const factor = trafficFactor(h, rain);
  const index = congestionIndex(h, rain);

  const openReports = dbReports.filter((r) => r.status !== "resolved");
  const reportsNear = (lat: number, lng: number, km = 1.2) =>
    openReports.filter((r) => haversineKm([lat, lng], [r.lat, r.lng]) <= km).length;

  const corridors: CorridorStatus[] = CORRIDORS.map((c) => {
    const mid: [number, number] = [(c.from[0] + c.to[0]) / 2, (c.from[1] + c.to[1]) / 2];
    const nearby = reportsNear(mid[0], mid[1], Math.max(1.5, c.lengthKm / 2));
    const raw = Math.min(100, Math.round(index * (0.55 + 0.6 * c.weight) + nearby * 6));
    const level: CrowdLevel = raw >= 66 ? "High" : raw >= 36 ? "Medium" : "Low";
    const freeFlowMin = (c.lengthKm / 32) * 60;
    const delayMin = Math.round(freeFlowMin * (factor * (0.7 + 0.5 * c.weight) - 1));
    return { id: c.id, name: c.name, index: raw, level, delayMin: Math.max(0, delayMin), from: c.from, to: c.to, reportsNearby: nearby };
  }).sort((a, b) => b.index - a.index);

  const uniqStations = new Map<string, Station>();
  for (const s of ALL_STATIONS) if (!uniqStations.has(s.id)) uniqStations.set(s.id, s);
  const stations: StationCrowd[] = [...uniqStations.values()].map((s) => {
    const nearby = openReports.filter((r) => r.type === "overcrowding" && haversineKm([s.lat, s.lng], [r.lat, r.lng]) <= 0.6).length;
    const score = stationCrowdScore(s, h, nearby * 0.15);
    return { id: s.id, name: s.name, line: s.interchange ? "Interchange" : s.line === "purple" ? "Purple" : "Aqua", lat: s.lat, lng: s.lng, score: Math.round(score * 100) / 100, level: crowdFromScore(score), reportsNearby: nearby };
  }).sort((a, b) => b.score - a.score);

  const hourlyCrowd = Array.from({ length: 24 }, (_, hour) => {
    const shape = stationCrowdScore({ popularity: 1 } as Station, hour);
    return { hour, purple: Math.round(shape * 92), aqua: Math.round(shape * 88) };
  });

  const alerts: LiveSnapshot["alerts"] = [];
  if (weather) {
    if (weather.precipitation >= 3) alerts.push({ kind: "weather", title: `Heavy rain now (${weather.precipitation} mm/h)`, detail: "Expect waterlogging at low-lying underpasses (Khadki, Dapodi, Sinhagad Rd). Metro unaffected.", severity: "high", source: weather.source });
    else if (weather.precipitation > 0.2) alerts.push({ kind: "weather", title: `Light rain (${weather.precipitation} mm/h)`, detail: "Roads slippery; two-wheeler trips ~12% slower.", severity: "medium", source: weather.source });
    const wetHours = weather.hourly.filter((x) => x.precipProb >= 60).map((x) => x.time);
    if (wetHours.length) alerts.push({ kind: "weather", title: `Rain likely at ${wetHours.slice(0, 3).join(", ")}${wetHours.length > 3 ? "…" : ""}`, detail: "Prefer metro / covered waits; carry rain gear for last-mile.", severity: "low", source: weather.source });
    if (weather.visibilityKm !== null && weather.visibilityKm < 2) alerts.push({ kind: "weather", title: `Low visibility (${weather.visibilityKm} km)`, detail: "Drive slow on highways; headlights on.", severity: "medium", source: weather.source });
  }
  if (flood && flood.risk !== "Low") alerts.push({ kind: "flood", title: `River discharge ${flood.risk.toLowerCase()} (${flood.dischargeMax3d} m³/s peak in 3 days)`, detail: "Avoid riverside roads (Bund Garden, Sangam Bridge, Baba Bhide bridge) if PMC issues advisories.", severity: flood.risk === "High" ? "high" : "medium", source: flood.source });
  if (air && air.aqi > 150) alerts.push({ kind: "air", title: `Air quality ${air.category} (AQI ${air.aqi})`, detail: "Sensitive groups: prefer metro over open-air modes; wear a mask.", severity: "medium", source: air.source });
  for (const ev of nasaEvents.slice(0, 3)) {
    if (ev.distanceKm < 300) alerts.push({ kind: "nasa", title: `${ev.category}: ${ev.title}`, detail: `${ev.distanceKm} km from Pune · NASA EONET tracked event`, severity: ev.distanceKm < 80 ? "high" : "low", source: "NASA EONET" });
  }
  for (const d of dbDisruptions) alerts.push({ kind: d.kind, title: d.title, detail: d.description, severity: d.severity as "low" | "medium" | "high", source: d.source });

  const metroOpen = h >= 6 && h < 23;
  const bestRoutes = [
    { title: "Hinjawadi ⇄ City", mode: "metro", tag: metroOpen ? "Recommended" : "After 06:00", detail: factor > 1.3 ? "Highway congested: bike-taxi/feeder to Line 3 (if operating) or PMPML to Shivajinagar, then Metro." : "Road traffic moderate: cab/auto ok; Line 3 to District Court where operating." },
    { title: "PCMC ⇄ Swargate", mode: "metro", tag: "Traffic-proof", detail: `Purple Line end-to-end ${34} min, ₹35 — beats road by ${Math.max(10, Math.round(55 * factor - 34))} min right now.` },
    { title: "Kothrud ⇄ Pune Station", mode: "metro", tag: "Cheapest", detail: `Aqua Line Vanaz → Pune Railway Station ~24 min, ₹30; auto would be ~₹${Math.round(30 + 8 * 20)} in current traffic.` },
    { title: "Airport ⇄ City", mode: "taxi", tag: "Last-mile", detail: "Take Aqua Line to Ramwadi, then auto/cab ~4 km to Pune Airport (≈₹80–100, 12–18 min)." },
    { title: "Katraj / Sinhagad Rd ⇄ Centre", mode: "bus", tag: isPeakHour(h) ? "Peak-hour saver" : "Value", detail: "PMPML to Swargate hub, then Purple Line under the old city — avoids Satara Rd/Laxmi Rd jams." },
  ];

  const data: LiveSnapshot = {
    updatedAt: now.toISOString(),
    istHour: Math.round(istHour * 100) / 100,
    isPeak: isPeakHour(h),
    metroOpen,
    weather,
    air,
    flood,
    nasaEvents,
    traffic: {
      index,
      factor,
      label: index >= 66 ? "High" : index >= 36 ? "Medium" : "Low",
      hourly: Array.from({ length: 24 }, (_, hour) => ({ hour, index: congestionIndex(hour, rain) })),
      corridors,
      methodology: "Congestion index = Pune time-of-day pattern × live rain (Open-Meteo) + nearby community reports. Not a sensor feed; cross-check with Google/Mappls traffic layers.",
    },
    crowd: { stations, hourly: hourlyCrowd },
    disruptions: dbDisruptions,
    reports: dbReports,
    bestRoutes,
    alerts,
  };
  cache = { at: Date.now(), data };
  return data;
}

export const METRO_SERVICE = METRO_FACTS;
