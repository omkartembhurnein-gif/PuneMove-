"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import PuneMap from "@/components/PuneMap";
import { PageHeader, LevelChip, SectionTitle, Spinner, SourceNote, TiltCard, Reveal } from "@/components/ui";
import { IconLocate } from "@/components/Icons";
import { useLive, timeAgo } from "@/lib/useLive";
import { useI18n } from "@/lib/i18n";
import { EMERGENCY_NUMBERS, REPORT_TYPES } from "@/lib/metro-data";
import { MODE_LABEL, type RouteOption } from "@/lib/routing";
import type { GeoResult } from "@/lib/geo";

export default function SafetyPage() {
  const { t } = useI18n();
  const { data } = useLive();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [wellLit, setWellLit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ from: GeoResult; to: GeoResult; options: RouteOption[] } | null>(null);
  const [err, setErr] = useState("");
  const [coords, setCoords] = useState<[number, number] | null>(null);

  const hour = Math.floor(data?.istHour ?? 12);
  const night = hour >= 20 || hour < 6;
  const unsafe = useMemo(
    () =>
      (data?.reports ?? []).filter(
        (r) =>
          ["unsafe_location", "broken_streetlight", "blocked_footpath", "accident"].includes(r.type) &&
          r.status !== "resolved",
      ),
    [data],
  );

  const plan = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from, to }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setRes(j);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const safest = useMemo(() => {
    if (!res?.options.length) return null;
    const score = (o: RouteOption) =>
      wellLit && night ? o.safety * 10 - o.minutes * 0.01 : o.safety * 0.7 + Math.max(0, 100 - o.minutes) * 0.3;
    return [...res.options].sort((a, b) => score(b) - score(a))[0];
  }, [res, wellLit, night]);

  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => setCoords([p.coords.latitude, p.coords.longitude]),
      () => setErr("Location permission denied"),
    );

  const sosText = encodeURIComponent(
    `SOS from PuneMove. I need help.${coords ? ` My location: https://maps.google.com/?q=${coords[0]},${coords[1]}` : ""} Time: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`,
  );

  return (
    <div>
      <PageHeader
        eyebrow={t("nav_safety")}
        title="Safety-focused navigation"
        subtitle={`Well-lit routing, community-reported dark or unsafe stretches, emergency contacts and one-tap SOS. ${
          night
            ? "It is night-time in Pune — well-lit preference is active."
            : "Daytime mode active; after 20:00 IST scoring shifts strongly toward staffed metro, cabs and lit arterial roads."
        }`}
      />

      {/* SOS */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Reveal>
          <TiltCard className="p-5">
            <div className="flex items-center justify-between">
              <span className="font-display font-semibold text-white">{t("sos")} · Emergency</span>
              <span className={`chip ${night ? "level-Medium" : "level-Low"}`}>
                {night ? "Night mode" : "Day mode"}
              </span>
            </div>
            <div className="mt-4 flex items-center gap-4">
              <a
                href="tel:112"
                className="relative flex h-20 w-20 flex-none items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-rose-700 font-display text-xl font-bold text-white shadow-[0_8px_28px_rgba(239,68,68,0.45)]"
              >
                <span className="absolute inset-0 animate-ping rounded-full bg-red-500/35" />
                <span className="relative">112</span>
              </a>
              <div className="flex-1 space-y-2 text-sm">
                <button onClick={locate} className="btn-ghost w-full !py-1.5 text-xs">
                  <IconLocate size={13} />
                  <span>{coords ? `${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}` : t("useMyLocation")}</span>
                </button>
                <a
                  className="btn-ghost w-full !py-1.5 text-xs"
                  href={`https://wa.me/?text=${sosText}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp SOS + location
                </a>
                <a className="btn-ghost w-full !py-1.5 text-xs" href={`sms:?body=${sosText}`}>
                  SMS SOS + location
                </a>
              </div>
            </div>
            <div className="mt-3 text-[11px] leading-relaxed text-white/45">
              112 is India&apos;s unified emergency helpline (police, fire, ambulance). Inside Metro coaches, use the
              passenger emergency talk-back or call 1800 270 5501.
            </div>
          </TiltCard>
        </Reveal>
        <Reveal delay={0.08} className="lg:col-span-2">
          <TiltCard className="p-5">
            <SectionTitle>{t("emergencyContacts")}</SectionTitle>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {EMERGENCY_NUMBERS.map((n) => (
                <a
                  key={n.number}
                  href={`tel:${n.number.replace(/\s|\+/g, "")}`}
                  className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5 transition hover:border-[#38bdf8]/40"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{n.label}</div>
                    {n.note && <div className="text-[10px] text-white/45">{n.note}</div>}
                  </div>
                  <span className="font-mono text-sm font-semibold text-[#38bdf8]">{n.number}</span>
                </a>
              ))}
            </div>
          </TiltCard>
        </Reveal>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-2">
          <TiltCard className="p-5">
            <SectionTitle>Safer route finder</SectionTitle>
            <input className="input mb-2" placeholder={t("from")} value={from} onChange={(e) => setFrom(e.target.value)} />
            <input className="input mb-3" placeholder={t("to")} value={to} onChange={(e) => setTo(e.target.value)} />
            <div className="mb-3 flex items-center gap-3 text-sm text-white/80">
              <button
                type="button"
                role="switch"
                aria-checked={wellLit}
                aria-label="Prefer well-lit, staffed and tracked options"
                onClick={() => setWellLit((v) => !v)}
                className={`relative h-6 w-11 flex-none cursor-pointer rounded-full transition ${
                  wellLit ? "bg-[#1ba3c6]" : "bg-white/15"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
                    wellLit ? "left-[22px]" : "left-0.5"
                  }`}
                />
              </button>
              <span className="text-xs text-white/75">Prefer well-lit, staffed & tracked options</span>
            </div>
            <button onClick={plan} disabled={busy || !from || !to} className="btn-primary w-full">
              {busy ? t("planning") : "Find safest route"}
            </button>
            {err && <div className="mt-2 text-sm text-red-300">{err}</div>}
            {safest && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 rounded-xl border border-[#38bdf8]/35 bg-[#38bdf8]/5 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{safest.title}</span>
                  <span className="chip text-[#38bdf8]">Safety {safest.safety}/100</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-xs text-white/60">
                  <span>
                    {Math.round(safest.minutes)} min · {safest.cost ? `₹${safest.cost}` : "free"}
                  </span>
                  <LevelChip level={safest.crowd} />
                </div>
                <ul className="mt-2 space-y-1 text-xs text-white/65">
                  {safest.notes.map((n) => (
                    <li key={n}>• {n}</li>
                  ))}
                </ul>
                <div className="mt-2 text-[11px] text-white/45">
                  Other options:{" "}
                  {res?.options
                    .filter((o) => o.id !== safest.id)
                    .slice(0, 3)
                    .map((o) => `${MODE_LABEL[o.primaryMode]} ${o.safety}`)
                    .join(" · ")}
                </div>
              </motion.div>
            )}
          </TiltCard>
          <TiltCard className="p-5">
            <SectionTitle>Safety playbook</SectionTitle>
            <ul className="space-y-2 text-sm leading-relaxed text-white/70">
              <li>
                • Metro stations and coaches are CCTV-monitored and staffed until 23:00; emergency talk-back buttons are
                available inside every coach.
              </li>
              <li>
                • After 20:00 IST, prefer main arterial corridors (JM Rd, FC Rd, Karve Rd, Nagar Rd, University Rd) over
                internal lanes.
              </li>
              <li>
                • Share tracked cab or auto trips with trusted contacts via{" "}
                <Link href="/trip" className="text-[#38bdf8] underline underline-offset-2">
                  Trip Share
                </Link>
                .
              </li>
              <li>• Women helpline: 1091 / 181 · Pune Police control room: 112.</li>
            </ul>
          </TiltCard>
        </div>
        <div className="xl:col-span-3">
          <SectionTitle right={<span className="text-xs text-white/50">{unsafe.length} open reports</span>}>
            Reported dark & unsafe stretches
          </SectionTitle>
          <PuneMap
            height={420}
            fit={!!res}
            lines={safest ? [{ coords: safest.geometry, color: "#38bdf8", weight: 6 }] : []}
            markers={[
              ...unsafe.map((r) => ({
                lat: r.lat,
                lng: r.lng,
                color:
                  r.type === "unsafe_location"
                    ? "#ff5a5a"
                    : r.type === "broken_streetlight"
                      ? "#ffd166"
                      : "#f26522",
                size: 14,
                pulse: r.severity === "high",
                popup: `<b>${r.title}</b><br/>${r.area} · ${r.severity} · ${timeAgo(r.createdAt)}`,
              })),
              ...(res
                ? [
                    { lat: res.from.lat, lng: res.from.lng, color: "#6ee7a8", label: "Start" },
                    { lat: res.to.lat, lng: res.to.lng, color: "#ff5a5a", label: "End" },
                  ]
                : []),
              ...(coords ? [{ lat: coords[0], lng: coords[1], color: "#38bdf8", label: "You", pulse: true }] : []),
            ]}
          />
          <div className="mt-3 space-y-1.5">
            {unsafe.slice(0, 6).map((r) => (
              <div key={r.id} className="glass flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm">
                <span className="text-white/85">
                  <span className="mr-1.5 text-xs text-white/45">
                    [{REPORT_TYPES.find((x) => x.id === r.type)?.label ?? r.type}]
                  </span>
                  {r.title} <span className="text-white/45">· {r.area}</span>
                </span>
                <LevelChip level={r.severity === "high" ? "High" : r.severity === "medium" ? "Medium" : "Low"} />
              </div>
            ))}
            {!data && <Spinner />}
          </div>
          <SourceNote>
            Safety score (0–100) per mode factors staffed/tracked baseline, night penalty and walking-distance exposure.
            Always exercise personal judgement and call 112 in an emergency.
          </SourceNote>
        </div>
      </div>
    </div>
  );
}
