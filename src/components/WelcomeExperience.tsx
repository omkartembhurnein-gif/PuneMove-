"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { MetroLogo } from "@/components/Logos";
import { NAV } from "@/components/AppShell";
import { useI18n } from "@/lib/i18n";
import { Kbd } from "@/components/ui";
import { NavIcon } from "@/components/Icons";

const DESC: Record<string, string> = {
  "/dashboard": "What is happening in Pune right now — traffic, weather, floods, crowding and alerts.",
  "/routes": "Compare metro, bus, auto, cab, bike, cycle & walking by time, cost, CO₂, crowd & safety.",
  "/live": "Delays, congestion corridors, rain & river data, NASA hazard events and satellite views.",
  "/last-mile": "From any metro station to your door: walk, e-rickshaw, feeder, cycle or bike-taxi.",
  "/crowd": "Low / Medium / High crowd labels for stations, buses, roads and popular corridors.",
  "/safety": "Well-lit routing, unsafe-area reports, SOS and one-tap emergency contacts.",
  "/accessibility": "Lifts, ramps, tactile paths, low-floor buses and elderly-friendly routing.",
  "/report": "Report potholes, missing buses, overcrowding, blocked footpaths or dark streets.",
  "/trip": "Share live trip progress with trusted contacts and trigger SOS instantly.",
  "/ai": "Pune transit copilot with live city context, answering in English, Hindi or Marathi.",
  "/tickets": "Official Pune Metro ticketing channels, fare calculator and live network map.",
};

export default function WelcomeExperience({ displayName }: { displayName: string }) {
  const router = useRouter();
  const { t } = useI18n();
  const [phase, setPhase] = useState(0);
  const [sel, setSel] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setPhase(1), 2400);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (phase !== 1) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)) event.preventDefault();
      if (event.key === "ArrowRight") setSel((s) => (s + 1) % NAV.length);
      if (event.key === "ArrowLeft") setSel((s) => (s - 1 + NAV.length) % NAV.length);
      if (event.key === "ArrowDown") setSel((s) => Math.min(NAV.length - 1, s + 4));
      if (event.key === "ArrowUp") setSel((s) => Math.max(0, s - 4));
      if (
        event.key === "Enter" &&
        !(event.target instanceof HTMLElement && event.target.closest("button,a,input,select,textarea"))
      ) {
        router.push(NAV[sel].href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, sel, router]);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" />
      <Link href="/dashboard" prefetch={false} className="btn-ghost absolute right-4 top-4 z-30 text-xs md:right-6 md:top-6">
        {t("continueTo")} →
      </Link>
      <AnimatePresence mode="wait">
        {phase === 0 ? (
          <motion.div
            key="logo2"
            className="relative z-10 flex min-h-screen flex-col items-center justify-center"
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.45 }}
          >
            <div className="relative flex items-center justify-center">
              <div className="animate-spin-slow absolute h-[340px] w-[340px] rounded-full border border-dashed border-[#38bdf8]/25" />
              <div
                className="animate-spin-rev absolute h-[410px] w-[410px] rounded-full border border-[#8e2c8c]/25"
                style={{ borderTopColor: "#38bdf8", borderRightColor: "transparent" }}
              />
              <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="relative">
                <MetroLogo size={260} animate dark />
              </motion.div>
            </div>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.1 }}
              className="mt-6 text-center"
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#38bdf8]">
                Pune Urban Mobility OS
              </div>
              <div className="mt-2 font-display text-2xl font-bold text-white">
                {t("welcomeBack")}, {displayName}
              </div>
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="features"
            className="relative z-10 mx-auto max-w-6xl px-4 pb-14 pt-20"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="mb-9 flex flex-col items-center text-center">
              <MetroLogo size={76} showText={false} />
              <h1 className="mt-4 font-display text-3xl font-bold text-white md:text-4xl">{t("features")}</h1>
              <p className="mt-2.5 flex items-center gap-2 text-sm text-white/50">
                {t("useArrows")} <Kbd>←</Kbd>
                <Kbd>→</Kbd>
                <Kbd>Enter</Kbd>
              </p>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {NAV.map((n, i) => {
                const active = sel === i;
                return (
                  <button
                    key={n.href}
                    type="button"
                    onMouseEnter={() => setSel(i)}
                    onFocus={() => setSel(i)}
                    onClick={() => router.push(n.href)}
                    className={`glass relative cursor-pointer rounded-2xl p-4 text-left transition ${
                      active ? "neon-border bg-white/[0.06]" : "hover:border-white/[0.16]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-xl"
                        style={{
                          background: `${n.color}1e`,
                          border: `1px solid ${n.color}40`,
                          color: n.color,
                        }}
                      >
                        <NavIcon id={n.href} size={18} />
                      </span>
                      <span className="font-mono text-[11px] text-white/30">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <div className="mt-3 font-display text-base font-semibold text-white">{t(n.key)}</div>
                    <div className="mt-1 text-xs leading-relaxed text-white/55">{DESC[n.href]}</div>
                  </button>
                );
              })}
              <div className="flex items-center justify-center">
                <Link href="/dashboard" className="btn-primary w-full py-3.5">
                  {t("continueTo")} →
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
