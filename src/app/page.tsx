"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { MetroBadge } from "@/components/Logos";
import MetroTrain3D from "@/components/MetroTrain3D";
import { useI18n } from "@/lib/i18n";

export default function IntroPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [stage, setStage] = useState(0);
  const dest = useRef("/login");
  const navigated = useRef(false);

  const go = useCallback(() => {
    if (navigated.current) return;
    navigated.current = true;
    router.push(dest.current);
  }, [router]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (j.user) dest.current = "/dashboard";
      })
      .catch(() => {});
    const t1 = setTimeout(() => setStage(1), 2800);
    return () => clearTimeout(t1);
  }, []);

  useEffect(() => {
    if (stage === 2) {
      const t2 = setTimeout(() => go(), 2600);
      return () => clearTimeout(t2);
    }
  }, [stage, go]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#03040a]">
      {/* ambient */}
      <div className="grid-bg absolute inset-0 opacity-60" />
      <motion.div className="absolute -left-40 top-1/4 h-[520px] w-[520px] rounded-full bg-[#8e2c8c]/30 blur-[140px]" animate={{ x: [0, 60, 0], y: [0, -30, 0] }} transition={{ duration: 10, repeat: Infinity }} />
      <motion.div className="absolute -right-40 bottom-1/4 h-[520px] w-[520px] rounded-full bg-[#1ba3c6]/25 blur-[140px]" animate={{ x: [0, -60, 0], y: [0, 30, 0] }} transition={{ duration: 12, repeat: Infinity }} />
      {Array.from({ length: 28 }).map((_, i) => (
        <motion.span
          key={i}
          className="absolute h-1 w-1 rounded-full bg-white/60"
          style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%` }}
          animate={{ opacity: [0.1, 0.8, 0.1], scale: [0.6, 1.3, 0.6] }}
          transition={{ duration: 2 + (i % 5), repeat: Infinity, delay: (i % 7) * 0.4 }}
        />
      ))}

      <button onClick={go} className="btn-ghost absolute right-5 top-5 z-20 text-xs">
        {t("skip")} →
      </button>

      <AnimatePresence mode="wait">
        {stage === 0 && (
          <motion.div key="logo1" className="relative z-10 flex flex-col items-center" exit={{ opacity: 0, scale: 0.6, y: -140, filter: "blur(8px)" }} transition={{ duration: 0.7 }}>
            <div className="relative">
              {[0, 1, 2].map((i) => (
                <motion.span key={i} className="absolute inset-0 rounded-full border border-[#38f2ff]/40" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: [0.8, 2.2], opacity: [0.6, 0] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.8 }} />
              ))}
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-[46px] bg-white p-4 shadow-[0_30px_80px_rgba(27,163,198,0.35)]">
                <MetroBadge size={220} animate />
              </motion.div>
            </div>
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }} className="mt-8 font-tech text-xs uppercase tracking-[0.5em] text-[#38f2ff]">
              Maharashtra Metro Rail Corporation
            </motion.p>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }} className="mt-2 text-sm text-white/50">
              Pune · Pimpri-Chinchwad
            </motion.p>
          </motion.div>
        )}

        {stage === 1 && (
          <motion.div key="train" className="relative z-10 w-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.6 }}>
            <div className="mb-2 flex items-center justify-center gap-3">
              <MetroBadge size={56} />
              <div className="font-display text-xl font-bold text-white">Pune Metro</div>
            </div>
            <MetroTrain3D duration={6.2} onDone={() => setStage(2)} />
            <motion.div className="mt-2 text-center font-tech text-[11px] uppercase tracking-[0.5em] text-white/50" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.6, repeat: Infinity }}>
              Arriving · Smarter city movement
            </motion.div>
          </motion.div>
        )}

        {stage === 2 && (
          <motion.div key="brand" className="relative z-10 flex flex-col items-center text-center" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
            <motion.h1 className="gradient-text font-display text-6xl font-bold tracking-tight md:text-8xl" initial={{ letterSpacing: "0.4em", opacity: 0 }} animate={{ letterSpacing: "-0.02em", opacity: 1 }} transition={{ duration: 1 }}>
              PuneMove
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="mt-4 max-w-xl text-base text-white/70 md:text-lg">
              {t("tagline")}
            </motion.p>
            <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} onClick={go} className="btn-primary mt-8">
              {t("enter")} →
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* progress */}
      <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-white/5">
        <motion.div className="h-full bg-gradient-to-r from-[#8e2c8c] via-[#1ba3c6] to-[#f26522]" initial={{ width: "0%" }} animate={{ width: stage === 0 ? "25%" : stage === 1 ? "80%" : "100%" }} transition={{ duration: stage === 1 ? 6 : 2.5, ease: "linear" }} />
      </div>
    </div>
  );
}
