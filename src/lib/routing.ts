import {
  ALL_STATIONS,
  PURPLE_STATIONS,
  AQUA_STATIONS,
  SUBURBAN_STATIONS,
  METRO_FACTS,
  EMISSIONS_KG_PER_KM,
  metroFare,
  autoFare,
  cabFare,
  bikeTaxiFare,
  busFare,
  localTrainFare,
  isPeakHour,
  type Station,
  type LineId,
} from "./metro-data";
import { haversineKm, roadRoute, type LatLng, type GeoResult } from "./geo";
import { istNow } from "./time";

export type Mode = "walk" | "cycle" | "bike" | "auto" | "taxi" | "bus" | "metro" | "train" | "erickshaw";
export type CrowdLevel = "Low" | "Medium" | "High";

export interface RouteLeg {
  mode: Mode;
  from: string;
  to: string;
  minutes: number;
  km: number;
  detail?: string;
  line?: LineId;
  stops?: number;
}

export interface RouteOption {
  id: string;
  title: string;
  primaryMode: Mode;
  modes: Mode[];
  minutes: number;
  cost: number;
  km: number;
  carbonKg: number;
  crowd: CrowdLevel;
  accessibility: number;
  safety: number;
  legs: RouteLeg[];
  geometry: LatLng[];
  notes: string[];
  tags: string[];
  dataSource: string;
  departAdvice?: string;
}

export const MODE_LABEL: Record<Mode, string> = {
  walk: "Walking",
  cycle: "Cycling",
  bike: "Bike taxi",
  auto: "Auto-rickshaw",
  taxi: "Cab / Taxi",
  bus: "PMPML Bus",
  metro: "Pune Metro",
  train: "Suburban Train",
  erickshaw: "E-rickshaw",
};

export const MODE_ICON: Record<Mode, string> = {
  walk: "🚶",
  cycle: "🚲",
  bike: "🏍️",
  auto: "🛺",
  taxi: "🚕",
  bus: "🚌",
  metro: "🚇",
  train: "🚆",
  erickshaw: "🛺",
};

/** Typical Pune weekday congestion multiplier by hour (1 = free flow). */
export const TRAFFIC_PROFILE: number[] = [
  0.8, 0.75, 0.72, 0.72, 0.75, 0.85, 1.0, 1.2, 1.5, 1.6, 1.45, 1.3, 1.25, 1.25, 1.25, 1.3, 1.45, 1.65, 1.75, 1.6, 1.35, 1.1, 0.95, 0.85,
];

export function trafficFactor(hour: number, rainMm = 0, day = istNow().day): number {
  let f = TRAFFIC_PROFILE[((hour % 24) + 24) % 24];
  if (day === 0) f = 0.75 + (f - 0.75) * 0.5; // Sunday
  else if (day === 6) f = 0.8 + (f - 0.8) * 0.7; // Saturday
  if (rainMm > 0.5) f *= 1.12;
  if (rainMm > 3) f *= 1.15;
  return Math.round(f * 100) / 100;
}

export function congestionIndex(hour: number, rainMm = 0): number {
  const f = trafficFactor(hour, rainMm);
  return Math.max(5, Math.min(100, Math.round(((f - 0.7) / 1.2) * 100)));
}

export function crowdFromScore(score: number): CrowdLevel {
  if (score >= 0.66) return "High";
  if (score >= 0.36) return "Medium";
  return "Low";
}

/** Hourly ridership shape for metro stations (0..1). */
export function metroHourShape(hour: number): number {
  const shape = [0, 0, 0, 0, 0, 0, 0.2, 0.45, 0.8, 1.0, 0.85, 0.6, 0.55, 0.5, 0.5, 0.55, 0.7, 0.9, 1.0, 0.9, 0.7, 0.5, 0.3, 0.1];
  return shape[((hour % 24) + 24) % 24];
}

export function stationCrowdScore(st: Station, hour: number, reportBoost = 0): number {
  return Math.min(1, st.popularity * (0.35 + 0.65 * metroHourShape(hour)) + reportBoost);
}

// --- Metro graph -----------------------------------------------------------

interface Edge {
  to: string;
  line: LineId;
  km: number;
}
const graph = new Map<string, Edge[]>();
function link(a: Station, b: Station) {
  const km = Math.abs(a.kmFromStart - b.kmFromStart);
  if (!graph.has(a.id)) graph.set(a.id, []);
  if (!graph.has(b.id)) graph.set(b.id, []);
  graph.get(a.id)!.push({ to: b.id, line: a.line, km });
  graph.get(b.id)!.push({ to: a.id, line: a.line, km });
}
for (const list of [PURPLE_STATIONS, AQUA_STATIONS]) {
  for (let i = 0; i < list.length - 1; i++) link(list[i], list[i + 1]);
}

export interface MetroPath {
  stations: Station[];
  segments: { line: LineId; from: Station; to: Station; stops: number; km: number }[];
  km: number;
  hops: number;
  interchanges: number;
  rideMinutes: number;
  fare: number;
}

export function metroPath(fromId: string, toId: string): MetroPath | null {
  if (fromId === toId) return null;
  const prev = new Map<string, { id: string; line: LineId; km: number }>();
  const q: string[] = [fromId];
  const seen = new Set([fromId]);
  while (q.length) {
    const cur = q.shift()!;
    if (cur === toId) break;
    for (const e of graph.get(cur) ?? []) {
      if (seen.has(e.to)) continue;
      seen.add(e.to);
      prev.set(e.to, { id: cur, line: e.line, km: e.km });
      q.push(e.to);
    }
  }
  if (!prev.has(toId)) return null;
  const idPath: string[] = [toId];
  const lines: LineId[] = [];
  const kms: number[] = [];
  let cur = toId;
  while (cur !== fromId) {
    const p = prev.get(cur)!;
    lines.unshift(p.line);
    kms.unshift(p.km);
    cur = p.id;
    idPath.unshift(cur);
  }
  const stationFor = (id: string, line: LineId) =>
    ALL_STATIONS.find((s) => s.id === id && s.line === line) ?? ALL_STATIONS.find((s) => s.id === id)!;
  const segments: MetroPath["segments"] = [];
  let segStart = 0;
  for (let i = 1; i <= lines.length; i++) {
    if (i === lines.length || lines[i] !== lines[segStart]) {
      const line = lines[segStart];
      segments.push({
        line,
        from: stationFor(idPath[segStart], line),
        to: stationFor(idPath[i], line),
        stops: i - segStart,
        km: kms.slice(segStart, i).reduce((a, b) => a + b, 0),
      });
      segStart = i;
    }
  }
  const km = kms.reduce((a, b) => a + b, 0);
  const hops = lines.length;
  const interchanges = segments.length - 1;
  const rideMinutes = hops * 2.55 + interchanges * 4;
  return {
    stations: idPath.map((id, i) => stationFor(id, lines[Math.min(i, lines.length - 1)])),
    segments,
    km,
    hops,
    interchanges,
    rideMinutes,
    fare: metroFare(km),
  };
}

export function nearestStations(p: LatLng, n = 3): { station: Station; km: number }[] {
  const uniq = new Map<string, Station>();
  for (const s of ALL_STATIONS) if (!uniq.has(s.id)) uniq.set(s.id, s);
  return [...uniq.values()]
    .map((station) => ({ station, km: haversineKm(p, [station.lat, station.lng]) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}

function metroWaitMinutes(hour: number) {
  return (isPeakHour(hour) ? METRO_FACTS.peakHeadwayMin : METRO_FACTS.offPeakHeadwayMin) / 2 + 2; // + gate/platform time
}

function metroOpen(hour: number) {
  return hour >= 6 && hour < 23;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

function safetyFor(mode: Mode, hour: number, walkKm: number) {
  const night = hour >= 21 || hour < 6;
  const base: Record<Mode, number> = { metro: 92, taxi: 82, bus: 72, auto: 68, bike: 60, train: 70, walk: night ? 48 : 78, cycle: night ? 45 : 62, erickshaw: 65 };
  let s = base[mode];
  if (night) s -= 8;
  s -= Math.min(20, walkKm * 8);
  return Math.max(10, Math.min(100, Math.round(s)));
}

function accessibilityFor(mode: Mode, walkKm: number, interchanges = 0) {
  const base: Record<Mode, number> = { metro: 92, taxi: 85, auto: 55, bus: 60, bike: 25, train: 45, walk: 70, cycle: 20, erickshaw: 50 };
  const s = base[mode] - Math.min(35, walkKm * 20) - interchanges * 6;
  return Math.max(5, Math.min(100, Math.round(s)));
}

export interface PlanOptions {
  hour?: number;
  rainMm?: number;
  reportBoost?: Record<string, number>;
}

export async function planRoutes(from: GeoResult, to: GeoResult, opts: PlanOptions = {}): Promise<RouteOption[]> {
  const hour = opts.hour ?? istNow().hour;
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const rain = opts.rainMm ?? 0;
  const tf = trafficFactor(h, rain);
  const a: LatLng = [from.lat, from.lng];
  const b: LatLng = [to.lat, to.lng];
  const straight = haversineKm(a, b);

  const [drive, foot, cycle] = await Promise.all([
    roadRoute(a, b, "driving"),
    straight < 9 ? roadRoute(a, b, "foot") : Promise.resolve(null),
    straight < 22 ? roadRoute(a, b, "bike") : Promise.resolve(null),
  ]);
  const src = drive.source === "osrm" ? "OSRM (OpenStreetMap road network) + Pune RTA tariffs" : "Calibrated distance estimate + Pune RTA tariffs";

  const options: RouteOption[] = [];
  const driveMin = drive.durationMin * tf;
  const roadCrowd: CrowdLevel = tf > 1.45 ? "High" : tf > 1.15 ? "Medium" : "Low";

  // Auto-rickshaw
  options.push({
    id: "auto",
    title: "Auto-rickshaw (metered)",
    primaryMode: "auto",
    modes: ["auto"],
    minutes: round1(driveMin + 3),
    cost: autoFare(drive.distanceKm, h),
    km: round1(drive.distanceKm),
    carbonKg: round2(drive.distanceKm * EMISSIONS_KG_PER_KM.auto),
    crowd: roadCrowd,
    accessibility: accessibilityFor("auto", 0),
    safety: safetyFor("auto", h, 0),
    legs: [{ mode: "auto", from: from.name, to: to.name, minutes: round1(driveMin), km: round1(drive.distanceKm), detail: `Meter: ₹30 first 1.5 km + ₹20/km (RTA Pune, 1 Sep 2026)${h < 5 ? " · night +25%" : ""}` }],
    geometry: drive.geometry,
    notes: ["Insist on meter; fare card must be displayed.", tf > 1.4 ? `Road congestion high right now (×${tf}).` : `Road congestion factor ×${tf}.`],
    tags: ["door-to-door"],
    dataSource: src,
  });

  // Cab
  const surge = tf > 1.5 ? 1.3 : tf > 1.3 ? 1.15 : 1;
  options.push({
    id: "taxi",
    title: "App cab (Ola / Uber class)",
    primaryMode: "taxi",
    modes: ["taxi"],
    minutes: round1(driveMin + 6),
    cost: cabFare(drive.distanceKm, driveMin, surge),
    km: round1(drive.distanceKm),
    carbonKg: round2(drive.distanceKm * EMISSIONS_KG_PER_KM.taxi),
    crowd: roadCrowd,
    accessibility: accessibilityFor("taxi", 0),
    safety: safetyFor("taxi", h, 0),
    legs: [{ mode: "taxi", from: from.name, to: to.name, minutes: round1(driveMin), km: round1(drive.distanceKm), detail: surge > 1 ? `Indicative fare incl. ~${Math.round((surge - 1) * 100)}% peak surge` : "Indicative fare (dynamic pricing applies)" }],
    geometry: drive.geometry,
    notes: ["Trip is GPS-tracked; share ride status with contacts.", "Wheelchair-friendly if you request a larger vehicle."],
    tags: ["door-to-door", "tracked"],
    dataSource: src,
  });

  // Bike taxi
  options.push({
    id: "bike",
    title: "Bike taxi (Rapido class)",
    primaryMode: "bike",
    modes: ["bike"],
    minutes: round1(driveMin * 0.82 + 4),
    cost: bikeTaxiFare(drive.distanceKm),
    km: round1(drive.distanceKm),
    carbonKg: round2(drive.distanceKm * EMISSIONS_KG_PER_KM.bike),
    crowd: "Low",
    accessibility: accessibilityFor("bike", 0),
    safety: safetyFor("bike", h, 0),
    legs: [{ mode: "bike", from: from.name, to: to.name, minutes: round1(driveMin * 0.82), km: round1(drive.distanceKm), detail: "Fastest in heavy traffic · helmet mandatory" }],
    geometry: drive.geometry,
    notes: ["Cheapest motorised door-to-door option for solo travellers."],
    tags: ["solo", "peak-hour hack"],
    dataSource: src,
  });

  // Walk
  if (foot && foot.distanceKm <= 8) {
    options.push({
      id: "walk",
      title: "Walk",
      primaryMode: "walk",
      modes: ["walk"],
      minutes: round1(foot.durationMin),
      cost: 0,
      km: round1(foot.distanceKm),
      carbonKg: 0,
      crowd: "Low",
      accessibility: accessibilityFor("walk", foot.distanceKm),
      safety: safetyFor("walk", h, foot.distanceKm),
      legs: [{ mode: "walk", from: from.name, to: to.name, minutes: round1(foot.durationMin), km: round1(foot.distanceKm), detail: "Prefer main roads with streetlights after dark" }],
      geometry: foot.geometry,
      notes: [h >= 20 || h < 6 ? "Night walk: stick to well-lit arterial roads; use Trip Share." : "Zero emission, zero cost."],
      tags: ["zero-carbon"],
      dataSource: foot.source === "osrm" ? "OSRM pedestrian network (OpenStreetMap)" : "Distance estimate",
    });
  }

  // Cycle
  if (cycle && cycle.distanceKm <= 20) {
    options.push({
      id: "cycle",
      title: "Cycle (own / rental)",
      primaryMode: "cycle",
      modes: ["cycle"],
      minutes: round1(cycle.durationMin),
      cost: 0,
      km: round1(cycle.distanceKm),
      carbonKg: 0,
      crowd: "Low",
      accessibility: accessibilityFor("cycle", 0),
      safety: safetyFor("cycle", h, 0),
      legs: [{ mode: "cycle", from: from.name, to: to.name, minutes: round1(cycle.durationMin), km: round1(cycle.distanceKm), detail: "Use cycle tracks where available (JM Rd, Aundh, Baner, Hinjawadi)" }],
      geometry: cycle.geometry,
      notes: ["Zero emission. Metro stations have cycle stands; folding cycles allowed."],
      tags: ["zero-carbon", "fitness"],
      dataSource: cycle.source === "osrm" ? "OSRM cycling network (OpenStreetMap)" : "Distance estimate",
    });
  }

  // PMPML bus
  if (straight > 1.2) {
    const busSpeed = tf > 1.4 ? 11 : tf > 1.15 ? 13.5 : 16;
    const rideKm = drive.distanceKm * 1.08;
    const wait = isPeakHour(h) ? 9 : 14;
    const walkIn = 0.4;
    const walkOut = 0.4;
    const rideMin = (rideKm / busSpeed) * 60;
    const total = walkIn * 12 + wait + rideMin + walkOut * 12;
    options.push({
      id: "bus",
      title: "PMPML bus",
      primaryMode: "bus",
      modes: ["walk", "bus", "walk"],
      minutes: round1(total),
      cost: busFare(rideKm),
      km: round1(rideKm + walkIn + walkOut),
      carbonKg: round2(rideKm * EMISSIONS_KG_PER_KM.bus),
      crowd: isPeakHour(h) ? "High" : tf > 1.1 ? "Medium" : "Low",
      accessibility: accessibilityFor("bus", walkIn + walkOut),
      safety: safetyFor("bus", h, walkIn + walkOut),
      legs: [
        { mode: "walk", from: from.name, to: "Nearest PMPML stop", minutes: round1(walkIn * 12), km: walkIn },
        { mode: "bus", from: "PMPML stop", to: "PMPML stop near destination", minutes: round1(rideMin + wait), km: round1(rideKm), detail: `~${wait} min wait · low-floor e-bus where available` },
        { mode: "walk", from: "PMPML stop", to: to.name, minutes: round1(walkOut * 12), km: walkOut },
      ],
      geometry: drive.geometry,
      notes: ["Fare is PMPML ordinary stage fare (approx.). Daily pass available.", "Rainbow BRT corridors (Nagar Rd, Alandi Rd, Sangamwadi–Vishrantwadi) are faster where applicable."],
      tags: ["cheapest motorised", "PMPML"],
      dataSource: "PMPML stage-fare model + OSRM road distance (no public real-time feed)",
    });
  }

  // Metro
  if (metroOpen(h)) {
    const nearA = nearestStations(a, 2);
    const nearB = nearestStations(b, 2);
    const candidates: RouteOption[] = [];
    for (const sa of nearA) {
      for (const sb of nearB) {
        if (sa.station.id === sb.station.id) continue;
        if (sa.km > 9 || sb.km > 9) continue;
        const path = metroPath(sa.station.id, sb.station.id);
        if (!path) continue;
        if (path.km < Math.max(1.5, straight * 0.25)) continue; // metro leg too short to be useful
        const inKm = sa.km * 1.25;
        const outKm = sb.km * 1.25;
        const inMode: Mode = inKm <= 1.3 ? "walk" : inKm <= 6 ? "auto" : "bike";
        const outMode: Mode = outKm <= 1.3 ? "walk" : outKm <= 4 ? "erickshaw" : "auto";
        const legMin = (km: number, m: Mode) => (m === "walk" ? km * 12.5 : (km / 16) * 60 * Math.min(tf, 1.3) + 4);
        const inMin = legMin(inKm, inMode);
        const outMin = legMin(outKm, outMode);
        const wait = metroWaitMinutes(h);
        const total = inMin + wait + path.rideMinutes + outMin;
        const accessCost = (m: Mode, km: number) => (m === "walk" ? 0 : m === "erickshaw" ? Math.max(20, Math.round(km * 12)) : autoFare(km, h));
        const cost = path.fare + accessCost(inMode, inKm) + accessCost(outMode, outKm);
        const walkKm = (inMode === "walk" ? inKm : 0) + (outMode === "walk" ? outKm : 0);
        const boost = Math.max(opts.reportBoost?.[sa.station.id] ?? 0, opts.reportBoost?.[sb.station.id] ?? 0);
        const crowdScore = Math.max(...path.stations.map((s) => stationCrowdScore(s, h, boost)));
        const geometry: LatLng[] = [a, ...path.stations.map((s) => [s.lat, s.lng] as LatLng), b];
        const legs: RouteLeg[] = [
          { mode: inMode, from: from.name, to: `${sa.station.name} Metro`, minutes: round1(inMin), km: round1(inKm), detail: inMode === "walk" ? "Walk to station" : "First-mile ride to station" },
          ...path.segments.map((seg) => ({
            mode: "metro" as Mode,
            from: seg.from.name,
            to: seg.to.name,
            minutes: round1(seg.stops * 2.55),
            km: round1(seg.km),
            line: seg.line,
            stops: seg.stops,
            detail: `${seg.line === "purple" ? "Purple" : "Aqua"} Line · ${seg.stops} stop${seg.stops > 1 ? "s" : ""}`,
          })),
          { mode: outMode, from: `${sb.station.name} Metro`, to: to.name, minutes: round1(outMin), km: round1(outKm), detail: outMode === "walk" ? "Walk to destination" : "Last-mile ride from station" },
        ];
        candidates.push({
          id: `metro-${sa.station.id}-${sb.station.id}`,
          title: `Metro via ${sa.station.name} → ${sb.station.name}${path.interchanges ? " (change at Civil Court)" : ""}`,
          primaryMode: "metro",
          modes: [inMode, "metro", outMode],
          minutes: round1(total),
          cost,
          km: round1(inKm + path.km + outKm),
          carbonKg: round2((path.km * EMISSIONS_KG_PER_KM.metro + (inMode !== "walk" ? inKm * 0.07 : 0) + (outMode !== "walk" ? outKm * 0.05 : 0))),
          crowd: crowdFromScore(crowdScore),
          accessibility: accessibilityFor("metro", walkKm, path.interchanges),
          safety: safetyFor("metro", h, walkKm),
          legs,
          geometry,
          notes: [
            `Metro fare ₹${path.fare} (official slab ₹10–₹35) · headway ${isPeakHour(h) ? METRO_FACTS.peakHeadwayMin : METRO_FACTS.offPeakHeadwayMin} min · immune to road traffic`,
            "Lifts, escalators & tactile paths at all stations · wheelchair on request",
          ],
          tags: ["traffic-proof", "low-carbon", path.interchanges ? "1 interchange" : "direct"],
          dataSource: "Maha-Metro network + official fare slab; access legs via road estimate",
          departAdvice: isPeakHour(h) ? "Peak: expect standing room; next train within 7 min." : "Off-peak: trains every ~10 min, seats likely.",
        });
      }
    }
    candidates.sort((x, y) => x.minutes - y.minutes);
    if (candidates[0]) options.push(candidates[0]);
    const alt = candidates.find((c) => c.id !== candidates[0]?.id && c.legs[0].mode !== candidates[0]?.legs[0].mode);
    if (alt) options.push(alt);
  }

  // Suburban train (Pune–Lonavala)
  const nearRailA = SUBURBAN_STATIONS.map((s) => ({ s, km: haversineKm(a, [s.lat, s.lng]) })).sort((x, y) => x.km - y.km)[0];
  const nearRailB = SUBURBAN_STATIONS.map((s) => ({ s, km: haversineKm(b, [s.lat, s.lng]) })).sort((x, y) => x.km - y.km)[0];
  if (nearRailA && nearRailB && nearRailA.s.name !== nearRailB.s.name && nearRailA.km < 2.5 && nearRailB.km < 2.5) {
    const railKm = Math.abs(nearRailA.s.kmFromPune - nearRailB.s.kmFromPune);
    if (railKm >= 6) {
      const ride = (railKm / 42) * 60 + 2;
      const wait = 22;
      const inMin = nearRailA.km * 1.25 * 12;
      const outMin = nearRailB.km * 1.25 * 12;
      options.push({
        id: "train",
        title: `Local train ${nearRailA.s.name} → ${nearRailB.s.name}`,
        primaryMode: "train",
        modes: ["walk", "train", "walk"],
        minutes: round1(inMin + wait + ride + outMin),
        cost: localTrainFare(railKm),
        km: round1(railKm + (nearRailA.km + nearRailB.km) * 1.25),
        carbonKg: round2(railKm * EMISSIONS_KG_PER_KM.train),
        crowd: isPeakHour(h) ? "High" : "Medium",
        accessibility: accessibilityFor("train", (nearRailA.km + nearRailB.km) * 1.25),
        safety: safetyFor("train", h, (nearRailA.km + nearRailB.km) * 1.25),
        legs: [
          { mode: "walk", from: from.name, to: `${nearRailA.s.name} Rly Stn`, minutes: round1(inMin), km: round1(nearRailA.km * 1.25) },
          { mode: "train", from: nearRailA.s.name, to: nearRailB.s.name, minutes: round1(ride + wait), km: railKm, detail: "Pune–Lonavala EMU · ~every 30–60 min · check NTES/UTS" },
          { mode: "walk", from: `${nearRailB.s.name} Rly Stn`, to: to.name, minutes: round1(outMin), km: round1(nearRailB.km * 1.25) },
        ],
        geometry: [a, [nearRailA.s.lat, nearRailA.s.lng], [nearRailB.s.lat, nearRailB.s.lng], b],
        notes: ["Cheapest long-distance option; buy UTS mobile ticket.", "Low frequency – verify timings on NTES before leaving."],
        tags: ["cheapest", "low-frequency"],
        dataSource: "Central Railway Pune–Lonavala section (indicative timings)",
      });
    }
  }

  // Deterministic ordering: fastest first
  options.sort((x, y) => x.minutes - y.minutes);
  return options;
}

export interface LastMileOption {
  mode: Mode;
  title: string;
  minutes: number;
  cost: number;
  km: number;
  carbonKg: number;
  accessibility: number;
  safety: number;
  note: string;
}

export function lastMileOptions(distanceKm: number, hour: number): LastMileOption[] {
  const km = Math.max(0.2, distanceKm);
  const out: LastMileOption[] = [];
  if (km <= 2.5) out.push({ mode: "walk", title: "Walk", minutes: Math.round(km * 12.5), cost: 0, km, carbonKg: 0, accessibility: accessibilityFor("walk", km), safety: safetyFor("walk", hour, km), note: "Follow footpaths; metro exits have tactile paths." });
  if (km <= 6) out.push({ mode: "cycle", title: "Rental cycle / e-bike", minutes: Math.round((km / 12) * 60 + 2), cost: Math.max(10, Math.round(km * 5)), km, carbonKg: 0, accessibility: accessibilityFor("cycle", 0), safety: safetyFor("cycle", hour, 0), note: "Dockless e-bikes operate near major stations (availability varies)." });
  if (km <= 5) out.push({ mode: "erickshaw", title: "Shared e-rickshaw / feeder", minutes: Math.round((km / 14) * 60 + 5), cost: Math.max(10, Math.round(km * 10)), km, carbonKg: Math.round(km * 0.02 * 10) / 10, accessibility: accessibilityFor("erickshaw", 0.1), safety: safetyFor("erickshaw", hour, 0.1), note: "Shared fare per seat; PMPML feeder buses also serve major stations." });
  out.push({ mode: "auto", title: "Auto-rickshaw", minutes: Math.round((km / 16) * 60 + 3), cost: autoFare(km, hour), km, carbonKg: Math.round(km * 0.07 * 10) / 10, accessibility: accessibilityFor("auto", 0), safety: safetyFor("auto", hour, 0), note: "Pre-paid auto stands at Pune Railway Station & Swargate." });
  out.push({ mode: "bike", title: "Bike taxi", minutes: Math.round((km / 20) * 60 + 4), cost: bikeTaxiFare(km), km, carbonKg: Math.round(km * 0.055 * 10) / 10, accessibility: accessibilityFor("bike", 0), safety: safetyFor("bike", hour, 0), note: "Quickest during peak; helmet provided." });
  if (km > 1.5) out.push({ mode: "bus", title: "PMPML bus", minutes: Math.round((km / 13) * 60 + 10), cost: busFare(km), km, carbonKg: Math.round(km * 0.03 * 10) / 10, accessibility: accessibilityFor("bus", 0.3), safety: safetyFor("bus", hour, 0.3), note: "Check PMPML app for the next bus at the station stop." });
  return out;
}
