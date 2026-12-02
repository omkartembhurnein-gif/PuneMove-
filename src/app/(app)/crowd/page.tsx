"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import MetroNetworkSVG from "@/components/MetroNetworkSVG";
import PuneMap from "@/components/PuneMap";
import { CrowdLineChart, CompareBars } from "@/components/Charts";
import { PageHeader, LevelChip, SectionTitle, Spinner, SourceNote, TiltCard, Reveal } from "@/components/ui";
import { useLive, levelColor } from "@/lib/useLive";
import { useI18n } from "@/lib/i18n";
import { isPeakHour } from "@/lib/metro-data";

const POPULAR_ROUTES = [
  { name: "PCMC → Civil Court (Purple)", base: 0.85 },
  { name: "Vanaz → Pune Rly Stn (Aqua)", base: 0.8 },
  { name: "Swargate → Shivajinagar (Purple UG)", base: 0.75 },
  { name: "Ramwadi → Civil Court (Aqua)", base: 0.7 },
  { name: "Hinjawadi → Shivajinagar (road/PMPML)", base: 0.95 },
  { name: "Hadapsar → Swargate (PMPML)", base: 0.8 },
  { name: "Katraj → Swargate (PMPML/Satara Rd)", base: 0.75 },
  { name: "Kharadi → Yerawada (Nagar Rd)", base: 0.85 },
];

export default function CrowdPage() {
  const { t } = useI18n();
  const { data, loading } = useLive();
  const [line, setLine] = useState<"all" | "Purple" | "Aqua">("all");
  const hour = Math.floor(data?.istHour ?? 12);
  const stations = useMemo(() => (data?.crowd.stations ?? []).filter((s) => line === "all" || s.line === line || s.line === "Interchange"), [data, line]);
  const crowdMap = useMemo(() => Object.fromEntries((data?.crowd.stations ?? []).map((s) => [s.id, s.level])) as Record<string, "Low" | "Medium" | "High">, [data]);
  const shape = (h: number) => [0, 0, 0, 0, 0, 0, 0.2, 0.45, 0.8, 1, 0.85, 0.6, 0.55, 0.5, 0.5, 0.55, 0.7, 0.9, 1, 0.9, 0.7, 0.5, 0.3, 0.1][h];
  const routes = POPULAR_ROUTES.map((r) => {
    const score = Math.min(1, r.base * (0.35 + 0.65 * shape(hour)) * (data ? 0.8 + data.traffic.factor * 0.15 : 1));
    return { ...r, score, level: score >= 0.66 ? "High" : score >= 0.36 ? "Medium" : "Low" };
  });
  const counts = useMemo(() => {
    const c = { Low: 0, Medium: 0, High: 0 };
    for (const s of data?.crowd.stations ?? []) c[s.level]++;
    return c;
  }, [data]);

  return (
    <div>
      <PageHeader eyebrow={t("nav_crowd")} title="Crowd-level insights" subtitle={`Simple Low / Medium / High labels for metro stations, popular routes, buses and roads — ${isPeakHour(hour) ? "it is peak hour now" : "off-peak right now"}. Levels combine typical ridership curves, the current hour, live traffic and community overcrowding reports.`} />

      <div className="grid gap-4 sm:grid-cols-3">
        {(["Low", "Medium", "High"] as const).map((lv, i) => (
          <Reveal key={lv} delay={i * 0.08}>
            <TiltCard className="p-5" intensity={5}>
              <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-widest text-white/50">{lv} crowd stations</span><LevelChip level={lv} /></div>
              <div className="mt-2 font-display text-4xl font-bold" style={{ color: levelColor(lv) }}>{data ? counts[lv] : "…"}</div>
              <div className="text-xs text-white/45">of 29 operational stations</div>
            </TiltCard>
          </Reveal>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <SectionTitle right={<span className="text-xs text-white/50">tap a station on the planner for routes</span>}>Network crowd diagram · now</SectionTitle>
          <TiltCard className="p-3" intensity={2}>
            <MetroNetworkSVG crowd={crowdMap} />
          </TiltCard>
          <div className="mt-6">
            <SectionTitle>Hourly crowd forecast · today</SectionTitle>
            <TiltCard className="p-4" intensity={2}>
              {data ? <CrowdLineChart data={data.crowd.hourly} currentHour={hour} /> : <Spinner />}
              <SourceNote>Ridership shape derived from Pune Metro peak windows (08–11, 16–20) scaled by station footfall weights; community overcrowding reports within 600 m add weight. Indicative, not turnstile counts.</SourceNote>
            </TiltCard>
          </div>
        </div>
        <div className="space-y-6 xl:col-span-2">
          <div>
            <SectionTitle right={
              <div className="flex gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1 text-[11px]">
                {(["all", "Purple", "Aqua"] as const).map((l) => (<button key={l} onClick={() => setLine(l)} className={`rounded-lg px-2 py-1 font-semibold ${line === l ? "bg-white/15 text-white" : "text-white/50"}`}>{l}</button>))}
              </div>
            }>Stations ranked</SectionTitle>
            <div className="scrollbar-thin max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {loading && !data && <Spinner />}
              {stations.map((s, i) => (
                <motion.div key={s.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }} className="glass flex items-center gap-3 rounded-xl px-3 py-2">
                  <span className="w-5 text-xs text-white/35">{i + 1}</span>
                  <div className="flex-1">
                    <div className="text-sm text-white">{s.name}</div>
                    <div className="h-1 w-full rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${s.score * 100}%`, background: levelColor(s.level) }} /></div>
                  </div>
                  <LevelChip level={s.level} />
                </motion.div>
              ))}
            </div>
          </div>
          <TiltCard className="p-4" intensity={3}>
            <SectionTitle>Popular routes & buses</SectionTitle>
            <div className="space-y-1.5">
              {routes.map((r) => (
                <div key={r.name} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.03] px-3 py-1.5 text-sm"><span className="text-white/80">{r.name}</span><LevelChip level={r.level} /></div>
              ))}
            </div>
            <div className="mt-3 text-xs text-white/60">Roads: {data?.traffic.corridors.slice(0, 3).map((c) => `${c.name.split(" (")[0]} ${c.level}`).join(" · ")}</div>
            <Link href="/report" className="mt-3 inline-block text-xs font-semibold text-[#38f2ff]">Seeing a crowd? Report it →</Link>
          </TiltCard>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <SectionTitle>Crowd heat map</SectionTitle>
          <PuneMap height={360} markers={(data?.crowd.stations ?? []).map((s) => ({ lat: s.lat, lng: s.lng, color: levelColor(s.level), size: 10 + s.score * 14, pulse: s.level === "High", popup: `<b>${s.name}</b><br/>${s.level} · score ${Math.round(s.score * 100)}` }))} showMetro={false} />
        </div>
        <TiltCard className="p-4" intensity={2}>
          <SectionTitle>Top 8 stations · crowd score</SectionTitle>
          <CompareBars data={(data?.crowd.stations ?? []).slice(0, 8).map((s) => ({ name: s.name.split(" (")[0], value: Math.round(s.score * 100), fill: levelColor(s.level) }))} height={300} />
        </TiltCard>
      </div>
    </div>
  );
}
