"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import PuneMap from "@/components/PuneMap";
import { CompareBars, RouteRadar } from "@/components/Charts";
import { PageHeader, LevelChip, SectionTitle, Spinner, SourceNote, TiltCard } from "@/components/ui";
import { IconLocate, IconSwap } from "@/components/Icons";
import { useI18n } from "@/lib/i18n";
import { MODE_ICON, MODE_LABEL, type RouteOption, type LastMileOption, type Mode } from "@/lib/routing";
import type { GeoResult } from "@/lib/geo";
import type { Station } from "@/lib/metro-data";

interface PlanResponse {
  from: GeoResult;
  to: GeoResult;
  hour: number;
  trafficFactor: number;
  weather: { description: string; precipitation: number; temp: number } | null;
  options: RouteOption[];
  lastMile: { station: Station; km: number; options: LastMileOption[] } | null;
}

const QUICK = [
  "Hinjawadi Phase 1 (Rajiv Gandhi Infotech Park)",
  "Pune Railway Station (Pune Junction)",
  "Swargate",
  "Pune Airport (Lohegaon)",
  "Magarpatta City",
  "PCMC Bhavan Metro Station",
  "Kothrud",
  "Koregaon Park",
  "Savitribai Phule Pune University",
  "Katraj",
];
type Pref = "fastest" | "cheapest" | "greenest" | "safest" | "mostAccessible";
const PREF_COLORS: Record<Mode, string> = {
  metro: "#8e2c8c",
  bus: "#2e9e44",
  auto: "#f7a21b",
  taxi: "#1e88e5",
  bike: "#e0407f",
  walk: "#6ee7a8",
  cycle: "#38bdf8",
  train: "#b0479a",
  erickshaw: "#2e9e44",
};

function SearchBox({
  value,
  onChange,
  onPick,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  onPick: (r: GeoResult) => void;
  placeholder: string;
}) {
  const [sugs, setSugs] = useState<GeoResult[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    let stale = false;
    if (value.length < 2) {
      timer.current = setTimeout(() => {
        if (!stale) setSugs([]);
      }, 0);
      return () => {
        stale = true;
        if (timer.current) clearTimeout(timer.current);
      };
    }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/routes?q=${encodeURIComponent(value)}`);
        if (!res.ok) throw new Error("search failed");
        const r = await res.json();
        if (!stale) setSugs(r.results ?? []);
      } catch {
        if (!stale) setSugs([]);
      }
    }, 220);
    return () => {
      stale = true;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [value]);

  return (
    <div className="relative">
      <input
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      <AnimatePresence>
        {open && sugs.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="glass-strong absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl p-1"
          >
            {sugs.map((s, i) => (
              <li key={i}>
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10"
                  onMouseDown={() => {
                    onPick(s);
                    setOpen(false);
                  }}
                >
                  <span className="text-[11px] font-medium uppercase text-[#38bdf8]">
                    {s.source === "metro" ? "Metro" : s.source === "osm" ? "Map" : "Area"}
                  </span>
                  <span className="flex-1 truncate">
                    <span className="text-white">{s.name}</span>
                    <span className="ml-2 text-xs text-white/45">{s.area}</span>
                  </span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function RoutesPage() {
  const { t } = useI18n();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [fromCoords, setFromCoords] = useState<[number, number] | null>(null);
  const [toCoords, setToCoords] = useState<[number, number] | null>(null);
  const [hour, setHour] = useState<number | "now">("now");
  const [pref, setPref] = useState<Pref>("fastest");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<PlanResponse | null>(null);
  const [selected, setSelected] = useState<string>("");
  const [expanded, setExpanded] = useState<string>("");

  const plan = async () => {
    if (!from || !to) return;
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to,
          hour: hour === "now" ? undefined : hour,
          fromCoords: fromCoords ?? undefined,
          toCoords: toCoords ?? undefined,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setRes(j);
      setSelected(j.options[0]?.id ?? "");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const useGps = () => {
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        setFromCoords([p.coords.latitude, p.coords.longitude]);
        setFrom("My location");
      },
      () => setErr("Location permission denied — type an origin instead."),
    );
  };

  const sorted = useMemo(() => {
    if (!res) return [];
    const o = [...res.options];
    const crowdRank = { Low: 0, Medium: 1, High: 2 };
    if (pref === "fastest") o.sort((a, b) => a.minutes - b.minutes);
    if (pref === "cheapest") o.sort((a, b) => a.cost - b.cost || a.minutes - b.minutes);
    if (pref === "greenest") o.sort((a, b) => a.carbonKg - b.carbonKg || a.minutes - b.minutes);
    if (pref === "safest") o.sort((a, b) => b.safety - a.safety || crowdRank[a.crowd] - crowdRank[b.crowd]);
    if (pref === "mostAccessible") o.sort((a, b) => b.accessibility - a.accessibility || a.minutes - b.minutes);
    return o;
  }, [res, pref]);

  const best = useMemo(() => {
    const labels: Record<string, string[]> = {};
    if (!res?.options.length) return {} as Record<string, string>;
    const o = res.options;
    const award = (f: (x: RouteOption) => number, label: string, min = true) => {
      const id = [...o].sort((a, b) => (min ? f(a) - f(b) : f(b) - f(a)))[0].id;
      (labels[id] ??= []).push(label);
    };
    award((x) => x.minutes, t("fastest"));
    award((x) => x.cost, t("cheapest"));
    award((x) => x.carbonKg, t("greenest"));
    award((x) => x.safety, t("safest"), false);
    award((x) => x.accessibility, t("mostAccessible"), false);
    return Object.fromEntries(Object.entries(labels).map(([id, l]) => [id, l.join(" · ")]));
  }, [res, t]);

  const sel = res?.options.find((o) => o.id === selected) ?? res?.options[0];
  const radar = useMemo(() => {
    if (!res?.options.length) return [];
    const o = res.options;
    const minT = Math.min(...o.map((x) => x.minutes));
    const paid = o.filter((x) => x.cost > 0).map((x) => x.cost);
    const minC = paid.length ? Math.min(...paid) : 1;
    const maxCo = Math.max(...o.map((x) => x.carbonKg), 0.1);
    return sorted.slice(0, 3).map((x) => ({
      name: MODE_LABEL[x.primaryMode],
      color: PREF_COLORS[x.primaryMode],
      values: {
        Time: Math.round((minT / x.minutes) * 100),
        Cost: x.cost === 0 ? 100 : Math.round((minC / x.cost) * 100),
        Green: Math.round((1 - x.carbonKg / maxCo) * 100),
        Crowd: x.crowd === "Low" ? 100 : x.crowd === "Medium" ? 60 : 25,
        Access: x.accessibility,
        Safety: x.safety,
      },
    }));
  }, [res, sorted]);

  const mapMarkers = useMemo(() => {
    if (res) {
      return [
        { lat: res.from.lat, lng: res.from.lng, color: "#6ee7a8", label: "Start", pulse: true },
        { lat: res.to.lat, lng: res.to.lng, color: "#ff5a5a", label: "End" },
      ];
    }
    const list = [];
    if (fromCoords) list.push({ lat: fromCoords[0], lng: fromCoords[1], color: "#6ee7a8", label: "Origin", pulse: true });
    if (toCoords) list.push({ lat: toCoords[0], lng: toCoords[1], color: "#ff5a5a", label: "Destination" });
    return list;
  }, [res, fromCoords, toCoords]);

  return (
    <div>
      <PageHeader
        eyebrow={t("nav_routes")}
        title="Multi-modal route planner"
        subtitle="Compare Pune Metro, PMPML bus, auto-rickshaw, cab, bike-taxi, cycling and walking by time, fare, CO₂, crowding, accessibility and safety."
      />

      <TiltCard className="p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_auto]">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-white/50">
              {t("from")}
            </label>
            <div className="flex gap-2">
              <div className="flex-1">
                <SearchBox
                  value={from}
                  onChange={(v) => {
                    setFrom(v);
                    setFromCoords(null);
                  }}
                  onPick={(r) => {
                    setFrom(r.name);
                    setFromCoords([r.lat, r.lng]);
                  }}
                  placeholder="Area, landmark or metro station"
                />
              </div>
              <button
                type="button"
                onClick={useGps}
                className="btn-ghost !px-3"
                title={t("useMyLocation")}
                aria-label={t("useMyLocation")}
              >
                <IconLocate size={16} />
              </button>
            </div>
          </div>
          <div className="flex items-end justify-center">
            <button
              type="button"
              className="btn-ghost !px-3"
              onClick={() => {
                setFrom(to);
                setTo(from);
                setFromCoords(toCoords);
                setToCoords(fromCoords);
              }}
              title="Swap origin and destination"
              aria-label="Swap origin and destination"
            >
              <IconSwap size={16} />
            </button>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-white/50">
              {t("to")}
            </label>
            <SearchBox
              value={to}
              onChange={(v) => {
                setTo(v);
                setToCoords(null);
              }}
              onPick={(r) => {
                setTo(r.name);
                setToCoords([r.lat, r.lng]);
              }}
              placeholder="Where to?"
            />
          </div>
          <div className="flex items-end gap-2">
            <select
              className="input !w-auto"
              value={hour}
              onChange={(e) => setHour(e.target.value === "now" ? "now" : Number(e.target.value))}
            >
              <option value="now">Depart now</option>
              {Array.from({ length: 24 }).map((_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00
                </option>
              ))}
            </select>
            <button onClick={plan} disabled={busy || !from || !to} className="btn-primary whitespace-nowrap">
              {busy ? t("planning") : t("planRoute")}
            </button>
          </div>
        </div>
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              className="chip cursor-pointer hover:border-[#38bdf8]/50 hover:text-white"
              onClick={() => {
                if (!from) {
                  setFrom(q);
                  setFromCoords(null);
                } else {
                  setTo(q);
                  setToCoords(null);
                }
              }}
            >
              {q.split(" (")[0]}
            </button>
          ))}
        </div>
        {err && (
          <div className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {err}
          </div>
        )}
      </TiltCard>

      {busy && !res && (
        <div className="mt-6">
          <Spinner label="Querying road network, metro graph and live conditions…" />
        </div>
      )}

      {!res && !busy && (
        <div className="mt-6">
          <SectionTitle right={<span className="text-xs text-white/45">Click map to drop origin / destination pins</span>}>
            Pune Metro & city coverage map
          </SectionTitle>
          <PuneMap
            height={420}
            showPink
            markers={mapMarkers}
            onClick={(lat, lng) => {
              if (!fromCoords) {
                setFromCoords([lat, lng]);
                setFrom(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
              } else {
                setToCoords([lat, lng]);
                setTo(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
              }
            }}
          />
        </div>
      )}

      {res && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
            <span className="chip">
              {res.from.name} → {res.to.name}
            </span>
            <span className="chip tabular-nums">{String(res.hour).padStart(2, "0")}:00 IST</span>
            <span className="chip tabular-nums">Traffic factor ×{res.trafficFactor}</span>
            {res.weather && (
              <span className="chip">
                {res.weather.description} · {res.weather.precipitation} mm/h
              </span>
            )}
          </div>
          <div className="inline-flex flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1">
            {(["fastest", "cheapest", "greenest", "safest", "mostAccessible"] as Pref[]).map((p) => (
              <button
                key={p}
                onClick={() => setPref(p)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  pref === p
                    ? "bg-gradient-to-r from-[#8e2c8c] to-[#1ba3c6] text-white"
                    : "text-white/60 hover:text-white"
                }`}
              >
                {t(p)}
              </button>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-5">
            <div className="space-y-3 xl:col-span-3">
              {sorted.map((o) => {
                const active = sel?.id === o.id;
                return (
                  <div
                    key={o.id}
                    onClick={() => setSelected(o.id)}
                    className={`glass cursor-pointer rounded-2xl p-4 transition ${
                      active ? "neon-border" : "hover:border-white/[0.16] hover:bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-11 w-11 items-center justify-center rounded-xl text-xl"
                          style={{
                            background: `${PREF_COLORS[o.primaryMode]}20`,
                            border: `1px solid ${PREF_COLORS[o.primaryMode]}45`,
                          }}
                        >
                          {MODE_ICON[o.primaryMode]}
                        </span>
                        <div>
                          <div className="font-display text-base font-semibold text-white">{o.title}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-white/50">
                            {o.modes.map((m, k) => (
                              <span key={k}>
                                {MODE_LABEL[m]}
                                {k < o.modes.length - 1 ? " ›" : ""}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {best[o.id] && (
                          <span className="chip border-[#38bdf8]/40 text-[#38bdf8]">★ {best[o.id]}</span>
                        )}
                        {o.tags.slice(0, 2).map((tg) => (
                          <span key={tg} className="chip">
                            {tg}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-3.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
                      <Metric label={t("time")} value={`${Math.round(o.minutes)} ${t("min")}`} />
                      <Metric label={t("cost")} value={o.cost === 0 ? "Free" : `₹${o.cost}`} />
                      <Metric label={t("distance")} value={`${o.km} km`} />
                      <Metric label={t("carbon")} value={`${o.carbonKg} kg`} />
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-white/40">{t("crowd")}</div>
                        <div className="mt-0.5">
                          <LevelChip level={o.crowd} />
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-white/40">
                          {t("accessibility")} / {t("safety")}
                        </div>
                        <Bar value={o.accessibility} color="#3b82f6" />
                        <Bar value={o.safety} color="#e0407f" />
                      </div>
                    </div>
                    <button
                      type="button"
                      className="mt-3 cursor-pointer text-xs font-medium text-[#38bdf8] hover:underline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpanded(expanded === o.id ? "" : o.id);
                      }}
                    >
                      {expanded === o.id ? "Hide route steps ▲" : "Show route steps ▼"}
                    </button>
                    <AnimatePresence>
                      {expanded === o.id && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <ol className="mt-3 space-y-2 border-l border-white/10 pl-4">
                            {o.legs.map((l, k) => (
                              <li key={k} className="relative text-sm">
                                <span
                                  className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full"
                                  style={{
                                    background:
                                      l.line === "purple"
                                        ? "#8e2c8c"
                                        : l.line === "aqua"
                                          ? "#1ba3c6"
                                          : PREF_COLORS[l.mode],
                                  }}
                                />
                                <span className="font-medium text-white">
                                  {MODE_LABEL[l.mode]}: {l.from} → {l.to}
                                </span>
                                <span className="ml-2 text-xs tabular-nums text-white/50">
                                  {Math.round(l.minutes)} min · {l.km} km{l.stops ? ` · ${l.stops} stops` : ""}
                                </span>
                                {l.detail && <div className="text-xs text-white/50">{l.detail}</div>}
                              </li>
                            ))}
                          </ol>
                          <ul className="mt-3 space-y-1 text-xs text-white/60">
                            {o.notes.map((n) => (
                              <li key={n}>• {n}</li>
                            ))}
                            {o.departAdvice && <li>• {o.departAdvice}</li>}
                          </ul>
                          <SourceNote>{o.dataSource}</SourceNote>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            <div className="space-y-6 xl:col-span-2">
              <div>
                <SectionTitle>Route map</SectionTitle>
                <PuneMap
                  height={380}
                  fit
                  lines={sel ? [{ coords: sel.geometry, color: PREF_COLORS[sel.primaryMode], weight: 6 }] : []}
                  markers={mapMarkers}
                />
              </div>
              <TiltCard className="p-4">
                <SectionTitle>Top 3 · six-way comparison</SectionTitle>
                <RouteRadar series={radar} />
              </TiltCard>
              <TiltCard className="p-4">
                <SectionTitle>Time · cost · CO₂</SectionTitle>
                <CompareBars
                  data={sorted.map((o) => ({
                    name: MODE_LABEL[o.primaryMode],
                    value: Math.round(o.minutes),
                    fill: PREF_COLORS[o.primaryMode],
                  }))}
                  unit=" min"
                  height={170}
                />
                <CompareBars
                  data={sorted.map((o) => ({
                    name: MODE_LABEL[o.primaryMode],
                    value: o.cost,
                    fill: PREF_COLORS[o.primaryMode],
                  }))}
                  unit=" ₹"
                  height={170}
                />
                <CompareBars
                  data={sorted.map((o) => ({
                    name: MODE_LABEL[o.primaryMode],
                    value: o.carbonKg,
                    fill: PREF_COLORS[o.primaryMode],
                  }))}
                  unit=" kg CO₂"
                  height={170}
                />
              </TiltCard>
            </div>
          </div>

          {res.lastMile && (
            <TiltCard className="p-5">
              <SectionTitle right={<span className="text-xs text-white/50">{res.lastMile.km} km from station</span>}>
                Last-mile from {res.lastMile.station.name} Metro → {res.to.name}
              </SectionTitle>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {res.lastMile.options.map((o) => (
                  <div key={o.title} className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                    <div className="text-xs font-medium text-[#38bdf8]">{MODE_LABEL[o.mode]}</div>
                    <div className="mt-1 text-sm font-semibold text-white">{o.title}</div>
                    <div className="mt-0.5 text-xs tabular-nums text-white/60">
                      {o.minutes} min · {o.cost ? `₹${o.cost}` : "Free"}
                    </div>
                    <div className="mt-1 text-[11px] text-white/45">{o.note}</div>
                  </div>
                ))}
              </div>
            </TiltCard>
          )}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-white/40">{label}</div>
      <div className="font-display text-sm font-semibold tabular-nums text-white">{value}</div>
    </div>
  );
}
function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${value}%`, background: color }} />
    </div>
  );
}
