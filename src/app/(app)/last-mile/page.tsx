"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import PuneMap from "@/components/PuneMap";
import { CompareBars } from "@/components/Charts";
import { PageHeader, LevelChip, SectionTitle, Spinner, SourceNote, TiltCard } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { ALL_STATIONS, LINE_META } from "@/lib/metro-data";
import { MODE_ICON, MODE_LABEL, type RouteOption } from "@/lib/routing";
import type { GeoResult } from "@/lib/geo";

const stations = Array.from(new Map(ALL_STATIONS.map((s) => [s.id, s])).values());

export default function LastMilePage() {
  const { t } = useI18n();
  const [stationId, setStationId] = useState("ramwadi");
  const [dest, setDest] = useState("Pune Airport (Lohegaon)");
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<{ to: GeoResult; options: RouteOption[]; hour: number } | null>(null);
  const station = stations.find((s) => s.id === stationId)!;

  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/routes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from: `${station.name} Metro Station`, fromCoords: [station.lat, station.lng], to: pin ? "Pinned destination" : dest, toCoords: pin ?? undefined }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setRes(j);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const lastMile = useMemo(() => (res?.options ?? []).filter((o) => o.primaryMode !== "metro" && o.primaryMode !== "train" && o.primaryMode !== "taxi").sort((a, b) => a.minutes - b.minutes), [res]);
  const fastest = lastMile[0];

  return (
    <div>
      <PageHeader eyebrow={t("nav_lastmile")} title="Last-mile planning from any metro station" subtitle="The hardest part of a metro trip is the final 1–4 km. Pick a station, set where you're going (search or tap the map) and compare walking, cycling, shared e-rickshaw / feeder, auto and bike-taxi with real road distances." />
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-2">
          <TiltCard className="p-5" intensity={3}>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/50">Metro station</label>
            <select className="input" value={stationId} onChange={(e) => setStationId(e.target.value)}>
              {stations.map((s) => (<option key={s.id} value={s.id}>{s.name} · {LINE_META[s.line].shortName}{s.interchange ? " / Interchange" : ""}</option>))}
            </select>
            <label className="mb-1 mt-4 block text-xs font-semibold uppercase tracking-wider text-white/50">Final destination</label>
            <input className="input" value={pin ? `Pinned ${pin[0].toFixed(4)}, ${pin[1].toFixed(4)}` : dest} onChange={(e) => { setDest(e.target.value); setPin(null); }} placeholder="Office, home, hospital, mall…" />
            <div className="mt-2 text-[11px] text-white/45">Tip: tap anywhere on the map to pin an exact drop point.</div>
            <button onClick={go} disabled={busy} className="btn-primary mt-4 w-full">{busy ? t("planning") : "Find last-mile options"}</button>
            {err && <div className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{err}</div>}
          </TiltCard>

          <TiltCard className="p-5" intensity={3}>
            <SectionTitle>At {station.name}</SectionTitle>
            <ul className="space-y-1.5 text-sm text-white/70">
              <li>🚇 {LINE_META[station.line].name}{station.interchange ? " · Purple ⇄ Aqua interchange" : ""}{station.underground ? " · underground station" : " · elevated station"}</li>
              <li>🛗 Lifts, escalators, tactile paths · wheelchair on request</li>
              <li>🛺 Auto / e-rickshaw pick-up at station exits (prepaid stands at Pune Rly Stn & Swargate)</li>
              <li>🚌 PMPML feeder & regular buses at the nearest stop; check PMPML app for arrivals</li>
              <li>🚲 Cycle stands available; folding cycles permitted inside trains</li>
              {station.landmarks.map((l) => (<li key={l}>📍 {l}</li>))}
            </ul>
          </TiltCard>
        </div>

        <div className="space-y-6 xl:col-span-3">
          <PuneMap
            height={380}
            center={[station.lat, station.lng]}
            zoom={14}
            fit={!!res}
            onClick={(lat, lng) => setPin([lat, lng])}
            circles={[{ lat: station.lat, lng: station.lng, radius: 1000, color: "#6ee7a8" }, { lat: station.lat, lng: station.lng, radius: 2500, color: "#ffd166" }]}
            markers={[{ lat: station.lat, lng: station.lng, color: LINE_META[station.line].color, label: station.name, size: 18, pulse: true }, ...(pin ? [{ lat: pin[0], lng: pin[1], color: "#ff5a5a", label: "Drop point" }] : res ? [{ lat: res.to.lat, lng: res.to.lng, color: "#ff5a5a", label: res.to.name }] : [])]}
            lines={fastest ? [{ coords: fastest.geometry, color: "#38f2ff", weight: 5 }] : []}
          />
          <div className="flex gap-3 text-[11px] text-white/50"><span>🟢 1 km walkable ring</span><span>🟡 2.5 km e-rickshaw / cycle ring</span></div>

          {res && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {lastMile.map((o, i) => (
                  <motion.div key={o.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className={`glass rounded-2xl p-4 ${i === 0 ? "neon-border" : ""}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2"><span className="text-2xl">{MODE_ICON[o.primaryMode]}</span><span className="font-display font-semibold text-white">{MODE_LABEL[o.primaryMode]}</span></div>
                      {i === 0 && <span className="chip text-[#38f2ff]">★ {t("fastest")}</span>}
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
                      <div><div className="text-white/40">{t("time")}</div><div className="font-semibold text-white">{Math.round(o.minutes)} min</div></div>
                      <div><div className="text-white/40">{t("cost")}</div><div className="font-semibold text-white">{o.cost ? `₹${o.cost}` : "Free"}</div></div>
                      <div><div className="text-white/40">{t("distance")}</div><div className="font-semibold text-white">{o.km} km</div></div>
                      <div><div className="text-white/40">{t("carbon")}</div><div className="font-semibold text-white">{o.carbonKg} kg</div></div>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-white/55"><LevelChip level={o.crowd} /> access {o.accessibility} · safety {o.safety}</div>
                    <div className="mt-1 text-[11px] text-white/50">{o.notes[0]}</div>
                  </motion.div>
                ))}
                <div className="glass rounded-2xl p-4">
                  <div className="flex items-center gap-2"><span className="text-2xl">🛺</span><span className="font-display font-semibold text-white">Shared e-rickshaw / feeder</span></div>
                  <div className="mt-2 text-xs text-white/60">Shared e-rickshaws & PMPML feeder buses operate from major stations (Swargate, Pune Rly Stn, Ramwadi, Vanaz, PCMC). Typical per-seat fare ₹10–₹20 for 1–3 km; wait 3–8 min in daytime.</div>
                  <div className="mt-2 text-[11px] text-white/45">Availability varies by station & hour — reduced after 21:30.</div>
                </div>
              </div>
              <TiltCard className="p-4" intensity={2}>
                <SectionTitle>Minutes to destination by mode</SectionTitle>
                <CompareBars data={lastMile.map((o) => ({ name: MODE_LABEL[o.primaryMode], value: Math.round(o.minutes) }))} unit=" min" color="#2e9e44" />
                <SourceNote>Road distances via OSRM (OpenStreetMap) with time-of-day traffic factor; auto fare per Pune RTA tariff (₹30 / 1.5 km + ₹20/km); other fares indicative.</SourceNote>
              </TiltCard>
            </>
          )}
          {busy && <Spinner label="Computing last-mile options…" />}
        </div>
      </div>
    </div>
  );
}
