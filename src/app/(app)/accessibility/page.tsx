"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import PuneMap from "@/components/PuneMap";
import { PageHeader, LevelChip, SectionTitle, SourceNote, TiltCard, Reveal } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { ALL_STATIONS, LINE_META, METRO_FACTS } from "@/lib/metro-data";
import { MODE_ICON, type RouteOption } from "@/lib/routing";
import type { GeoResult } from "@/lib/geo";

const stations = Array.from(new Map(ALL_STATIONS.map((s) => [s.id, s])).values());
type Need = "wheelchair" | "elderly" | "lowvision" | "stroller";

export default function AccessibilityPage() {
  const { t } = useI18n();
  const [need, setNeed] = useState<Need>("wheelchair");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<{ from: GeoResult; to: GeoResult; options: RouteOption[] } | null>(null);
  const [q, setQ] = useState("");

  const plan = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/routes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from, to }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setRes(j);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const ranked = useMemo(() => {
    if (!res) return [];
    const walkKm = (o: RouteOption) => o.legs.filter((l) => l.mode === "walk").reduce((a, l) => a + l.km, 0);
    const score = (o: RouteOption) => {
      let s = o.accessibility;
      if (need === "elderly") s -= walkKm(o) * 15 + o.legs.filter((l) => l.mode === "metro").length * 4 + (o.crowd === "High" ? 15 : o.crowd === "Medium" ? 5 : 0);
      if (need === "wheelchair") s -= ["bike", "cycle", "auto", "erickshaw"].includes(o.primaryMode) ? 40 : 0;
      if (need === "lowvision") s += o.primaryMode === "metro" ? 10 : 0;
      if (need === "stroller") s -= o.primaryMode === "bike" ? 50 : 0;
      return s;
    };
    return [...res.options].map((o) => ({ o, s: Math.max(0, Math.min(100, Math.round(score(o)))) })).sort((a, b) => b.s - a.s);
  }, [res, need]);
  const filteredStations = stations.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <PageHeader eyebrow={t("nav_access")} title="Accessible travel options" subtitle="Wheelchair-accessible stations, lifts, ramps, tactile paths, low-floor buses and routes suitable for elderly users. Every operational Pune Metro station is designed to be barrier-free." />

      <div className="grid gap-4 md:grid-cols-4">
        {[
          { k: "wheelchair", icon: "♿", label: "Wheelchair", d: "Step-free: lifts + level boarding; avoid autos/bikes" },
          { k: "elderly", icon: "🧓", label: "Elderly", d: "Minimise walking, interchanges and crowding" },
          { k: "lowvision", icon: "🦯", label: "Low vision", d: "Tactile paths, audio announcements, staffed stations" },
          { k: "stroller", icon: "👶", label: "With stroller", d: "Lifts over escalators, no two-wheelers" },
        ].map((n, i) => (
          <Reveal key={n.k} delay={i * 0.06}>
            <button onClick={() => setNeed(n.k as Need)} className={`glass w-full rounded-2xl p-4 text-left transition ${need === n.k ? "neon-border" : "hover:bg-white/[0.06]"}`} data-cursor>
              <div className="text-2xl">{n.icon}</div>
              <div className="mt-1 font-display font-semibold text-white">{n.label}</div>
              <div className="text-xs text-white/55">{n.d}</div>
            </button>
          </Reveal>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-2">
          <TiltCard className="p-5" intensity={3}>
            <SectionTitle>Accessible route finder</SectionTitle>
            <input className="input mb-2" placeholder={t("from")} value={from} onChange={(e) => setFrom(e.target.value)} />
            <input className="input mb-3" placeholder={t("to")} value={to} onChange={(e) => setTo(e.target.value)} />
            <button onClick={plan} disabled={busy || !from || !to} className="btn-primary w-full">{busy ? t("planning") : `Find ${need}-friendly routes`}</button>
            {err && <div className="mt-2 text-sm text-red-300">{err}</div>}
            <div className="mt-4 space-y-2">
              {ranked.slice(0, 4).map(({ o, s }, i) => (
                <motion.div key={o.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className={`rounded-xl border p-3 ${i === 0 ? "border-[#1e88e5]/50 bg-[#1e88e5]/10" : "border-white/10 bg-white/[0.03]"}`}>
                  <div className="flex items-center justify-between"><span className="text-sm font-semibold text-white">{MODE_ICON[o.primaryMode]} {o.title}</span><span className="chip text-[#8ec5ff]">access {s}</span></div>
                  <div className="mt-1 text-xs text-white/60">{Math.round(o.minutes)} min · {o.cost ? `₹${o.cost}` : "free"} · walking {o.legs.filter((l) => l.mode === "walk").reduce((a, l) => a + l.km, 0).toFixed(1)} km · crowd <LevelChip level={o.crowd} /></div>
                </motion.div>
              ))}
            </div>
          </TiltCard>
          <TiltCard className="p-5" intensity={3}>
            <SectionTitle>Pune Metro accessibility features</SectionTitle>
            <ul className="space-y-1.5 text-sm text-white/70">{METRO_FACTS.accessibility.map((a) => (<li key={a}>✅ {a}</li>))}</ul>
            <div className="mt-3 text-sm text-white/70">🚌 <b className="text-white">PMPML:</b> electric buses (Olectra / PMI fleet) are low-floor with kneeling & ramp at the middle door; many CNG buses are semi-low-floor. Ask the conductor for ramp deployment.</div>
            <div className="mt-2 text-sm text-white/70">🚕 <b className="text-white">Cabs:</b> request larger vehicles (SUV/Prime) for foldable wheelchairs; <b className="text-white">autos</b> are not step-free.</div>
            <SourceNote>Station features per Maha-Metro station design standards (lifts, escalators, tactile paths, accessible toilets, wheelchairs on request at customer care). Report a broken lift/ramp from the Community Reports page so others are warned.</SourceNote>
          </TiltCard>
        </div>
        <div className="xl:col-span-3">
          <SectionTitle right={<input className="input !w-48 !py-1.5 !text-xs" placeholder="Filter stations…" value={q} onChange={(e) => setQ(e.target.value)} />}>Accessible stations directory</SectionTitle>
          <PuneMap height={320} fit={!!res} lines={ranked[0] ? [{ coords: ranked[0].o.geometry, color: "#1e88e5", weight: 6 }] : []} markers={res ? [{ lat: res.from.lat, lng: res.from.lng, color: "#6ee7a8", label: "Start" }, { lat: res.to.lat, lng: res.to.lng, color: "#ff5a5a", label: "End" }] : []} />
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {filteredStations.map((s) => (
              <div key={s.id} className="glass rounded-xl p-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-white">{s.name}</div>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: LINE_META[s.line].color }} />
                </div>
                <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                  <span className="chip">🛗 Lift</span><span className="chip">↗ Escalator</span><span className="chip">♿ Ramp/level boarding</span><span className="chip">🟨 Tactile path</span><span className="chip">🚻 Accessible toilet</span>
                  {s.underground && <span className="chip">⬇ Underground (deep lifts)</span>}
                  {s.interchange && <span className="chip text-[#ffd166]">⇄ Interchange (lift-connected)</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
