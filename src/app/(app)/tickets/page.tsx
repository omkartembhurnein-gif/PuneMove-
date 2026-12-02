"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import MetroNetworkSVG from "@/components/MetroNetworkSVG";
import PuneMap from "@/components/PuneMap";
import { MetroLogo } from "@/components/Logos";
import { PageHeader, SectionTitle, SourceNote, TiltCard, Reveal } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { ALL_STATIONS, LINE_META, METRO_FACTS, isPeakHour } from "@/lib/metro-data";
import { metroPath } from "@/lib/routing";

const stations = Array.from(new Map(ALL_STATIONS.map((s) => [s.id, s])).values());
const OFFICIAL = METRO_FACTS.officialWebsite;
const WA = `https://wa.me/919420101990?text=${encodeURIComponent("Hi")}`;

export default function TicketsPage() {
  const { t } = useI18n();
  const [from, setFrom] = useState("pcmc");
  const [to, setTo] = useState("swargate");
  const [frameOk, setFrameOk] = useState(true);
  const path = useMemo(() => metroPath(from, to), [from, to]);
  const hour = Number(new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }).slice(0, 2));
  const headway = isPeakHour(hour) ? METRO_FACTS.peakHeadwayMin : METRO_FACTS.offPeakHeadwayMin;

  return (
    <div>
      <PageHeader eyebrow={t("nav_tickets")} title={t("bookTickets")} subtitle="PuneMove does not sell tickets. Below are the official Maha-Metro channels for real tickets, a fare & journey calculator based on the official ₹10–₹35 slab, and the live network map." actions={<a href={OFFICIAL} target="_blank" rel="noreferrer" className="btn-primary text-sm">Open punemetrorail.org ↗</a>} />

      {/* Channels */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { icon: "💬", title: "WhatsApp ticketing", d: `Send "Hi" to ${METRO_FACTS.whatsappTicketing}, choose Line 1 & 2 (or Line 3), pick stations, pay via UPI and scan the QR at the gate.`, cta: "Open WhatsApp", href: WA },
          { icon: "📱", title: "Official Pune Metro app", d: "QR tickets, passes, station info and fares — Android & iOS. Download via the official website.", cta: "Get the app", href: OFFICIAL },
          { icon: "💳", title: "One Pune Card (NCMC)", d: "Tap-in / tap-out smart card usable on Pune Metro and PMPML buses; recharge at stations and online.", cta: "Learn more", href: OFFICIAL },
          { icon: "🏧", title: "Counters & TVMs", d: "Paper QR tickets from ticket counters and vending machines at every station, 06:00–23:00.", cta: "Station list", href: "#network" },
        ].map((c, i) => (
          <Reveal key={c.title} delay={i * 0.07}>
            <TiltCard className="flex h-full flex-col p-5" intensity={5}>
              <div className="text-3xl">{c.icon}</div>
              <div className="mt-2 font-display font-semibold text-white">{c.title}</div>
              <div className="mt-1 flex-1 text-xs text-white/60">{c.d}</div>
              <a href={c.href} target={c.href.startsWith("#") ? undefined : "_blank"} rel="noreferrer" className="btn-ghost mt-3 text-xs">{c.cta} ↗</a>
            </TiltCard>
          </Reveal>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        {/* Fare calculator */}
        <TiltCard className="p-5 xl:col-span-2" intensity={3}>
          <SectionTitle>{t("fareCalc")} · official slab</SectionTitle>
          <label className="mb-1 block text-xs uppercase tracking-wider text-white/50">{t("from")}</label>
          <select className="input mb-3" value={from} onChange={(e) => setFrom(e.target.value)}>{stations.map((s) => (<option key={s.id} value={s.id}>{s.name} ({LINE_META[s.line].shortName})</option>))}</select>
          <label className="mb-1 block text-xs uppercase tracking-wider text-white/50">{t("to")}</label>
          <select className="input" value={to} onChange={(e) => setTo(e.target.value)}>{stations.map((s) => (<option key={s.id} value={s.id}>{s.name} ({LINE_META[s.line].shortName})</option>))}</select>
          {path ? (
            <motion.div key={`${from}-${to}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-end justify-between">
                <div><div className="text-xs uppercase tracking-wider text-white/50">Fare</div><div className="font-display text-4xl font-bold text-white">₹{path.fare}</div></div>
                <div className="text-right text-xs text-white/60"><div>{path.km.toFixed(1)} km · {path.hops} stops</div><div>~{Math.round(path.rideMinutes)} min + {Math.round(headway / 2)} min wait</div><div>{path.interchanges ? "Change at Civil Court" : "Direct"}</div></div>
              </div>
              <ol className="mt-3 space-y-1 text-xs text-white/70">
                {path.segments.map((seg, i) => (<li key={i} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: LINE_META[seg.line].color }} />{LINE_META[seg.line].shortName} Line: {seg.from.name} → {seg.to.name} ({seg.stops} stops)</li>))}
              </ol>
              <div className="mt-3 flex gap-2">
                <a href={WA} target="_blank" rel="noreferrer" className="btn-primary flex-1 text-xs">Book on WhatsApp</a>
                <a href={OFFICIAL} target="_blank" rel="noreferrer" className="btn-ghost flex-1 text-xs">Official site</a>
              </div>
            </motion.div>
          ) : <div className="mt-4 text-sm text-white/50">Choose two different stations.</div>}
          <SourceNote>Fare slab (Purple/Aqua): ≤2 km ₹10 · ≤4 km ₹20 · ≤8 km ₹25 · ≤12 km ₹30 · beyond ₹35 (max). Line 3 (Hinjawadi–District Court) is ticketed separately at ₹12–₹62. Discounts on app/card as announced by Maha-Metro. Travel time ≈ 2.5 min per stop + 4 min interchange.</SourceNote>
        </TiltCard>

        <div className="space-y-6 xl:col-span-3">
          <TiltCard className="p-5" intensity={2}>
            <SectionTitle right={<span className="text-xs text-white/50">tap a station to set destination</span>}>Network · fare path</SectionTitle>
            <MetroNetworkSVG highlight={path ? path.stations.map((s) => s.id) : [from, to]} onSelect={(id) => setTo(id)} />
          </TiltCard>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { k: "Service hours", v: `${METRO_FACTS.firstTrain} – ${METRO_FACTS.lastTrain}` },
              { k: "Frequency", v: `${METRO_FACTS.peakHeadwayMin} min peak · ${METRO_FACTS.offPeakHeadwayMin}–15 min off-peak` },
              { k: "Customer care", v: METRO_FACTS.customerCare },
              { k: "Network", v: `${METRO_FACTS.operationalStations} stations · ${METRO_FACTS.operationalKm} km` },
              { k: "Interchange", v: METRO_FACTS.interchange },
              { k: "Max speed", v: `${METRO_FACTS.maxSpeedKmph} km/h` },
            ].map((f) => (<div key={f.k} className="glass rounded-xl p-3"><div className="text-[10px] uppercase tracking-wider text-white/45">{f.k}</div><div className="text-sm font-semibold text-white">{f.v}</div></div>))}
          </div>
        </div>
      </div>

      <div className="mt-6" id="network">
        <SectionTitle>Geographic network map (Purple · Aqua · Pink Line 3)</SectionTitle>
        <PuneMap height={420} showPink markers={path ? [{ lat: path.stations[0].lat, lng: path.stations[0].lng, color: "#6ee7a8", label: path.stations[0].name, size: 16 }, { lat: path.stations.at(-1)!.lat, lng: path.stations.at(-1)!.lng, color: "#ff5a5a", label: path.stations.at(-1)!.name, size: 16 }] : []} lines={path ? [{ coords: path.stations.map((s) => [s.lat, s.lng] as [number, number]), color: "#38f2ff", weight: 7, opacity: 0.9 }] : []} />
      </div>

      {/* Official site embed */}
      <div className="mt-6">
        <SectionTitle right={<a href={OFFICIAL} target="_blank" rel="noreferrer" className="text-xs text-[#38f2ff]">Open in new tab ↗</a>}>Official Maha-Metro website</SectionTitle>
        <div className="glass relative overflow-hidden rounded-2xl">
          <div className="flex items-center gap-2 border-b border-white/10 bg-black/30 px-3 py-2 text-xs text-white/60"><span className="h-2.5 w-2.5 rounded-full bg-red-400" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /><span className="ml-2 font-mono">{OFFICIAL}</span></div>
          {frameOk ? (
            <iframe title="Pune Metro official website" src={OFFICIAL} className="h-[620px] w-full bg-white" onError={() => setFrameOk(false)} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerPolicy="no-referrer" />
          ) : null}
          <div className="flex flex-col items-center gap-3 p-6 text-center text-sm text-white/60">
            <MetroLogo size={64} showText={false} />
            If the official site does not render above (many government sites block embedding), use the buttons: <span className="flex gap-2"><a href={OFFICIAL} target="_blank" rel="noreferrer" className="btn-ghost text-xs">punemetrorail.org ↗</a><a href={WA} target="_blank" rel="noreferrer" className="btn-ghost text-xs">WhatsApp {METRO_FACTS.whatsappTicketing} ↗</a></span>
          </div>
        </div>
        <SourceNote>Tickets, passes and cards are issued only by Maharashtra Metro Rail Corporation Ltd. and its authorised partners. PuneMove links to official channels and never handles payments.</SourceNote>
      </div>
    </div>
  );
}
