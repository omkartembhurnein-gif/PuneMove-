"use client";

import { motion } from "framer-motion";
import { PURPLE_STATIONS, AQUA_STATIONS, LINE_META } from "@/lib/metro-data";

/** Schematic (not-to-scale) Pune Metro network diagram, animated. */
export default function MetroNetworkSVG({ highlight = [], onSelect, crowd = {}, className = "" }: { highlight?: string[]; onSelect?: (id: string) => void; crowd?: Record<string, "Low" | "Medium" | "High">; className?: string }) {
  // Purple: diagonal from top-left (PCMC) to bottom (Swargate)
  const purplePts = PURPLE_STATIONS.map((s, i) => {
    const t = i / (PURPLE_STATIONS.length - 1);
    const x = i < 9 ? 120 + t * 300 : 350 + (i - 9) * 2;
    const y = i < 9 ? 40 + t * 330 : 300 + (i - 9) * 52;
    return { ...s, x, y };
  });
  // Aqua: from left (Vanaz) through Civil Court to right (Ramwadi)
  const aquaPts = AQUA_STATIONS.map((s, i) => {
    const t = i / (AQUA_STATIONS.length - 1);
    let x = 40 + t * 820;
    let y = 420 - Math.sin(t * Math.PI) * 60;
    if (s.id === "civil-court") {
      const cc = purplePts.find((p) => p.id === "civil-court")!;
      x = cc.x;
      y = cc.y;
    } else if (i > 8) {
      y = 360 - (i - 8) * 22;
    } else {
      y = 440 - i * 14;
    }
    return { ...s, x, y };
  });
  const path = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
  const crowdColor = (lv?: string) => (lv === "High" ? "#ff5a5a" : lv === "Medium" ? "#ffd166" : lv === "Low" ? "#6ee7a8" : "#fff");
  return (
    <svg viewBox="0 0 900 560" className={`w-full ${className}`} role="img" aria-label="Pune Metro network diagram">
      <defs>
        <filter id="net-glow">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <motion.path d={path(purplePts)} fill="none" stroke={LINE_META.purple.color} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" filter="url(#net-glow)" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease: "easeInOut" }} />
      <motion.path d={path(aquaPts)} fill="none" stroke={LINE_META.aqua.color} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" filter="url(#net-glow)" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, delay: 0.4, ease: "easeInOut" }} />
      {/* underground indication */}
      <path d={path(purplePts.slice(9))} fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="4 6" opacity="0.6" />
      {[...purplePts, ...aquaPts].map((s, i) => {
        const isHl = highlight.includes(s.id);
        const lv = crowd[s.id];
        return (
          <g key={`${s.line}-${s.id}`} onClick={() => onSelect?.(s.id)} style={{ cursor: onSelect ? "pointer" : "default" }} data-cursor>
            <motion.circle cx={s.x} cy={s.y} r={s.interchange ? 11 : 6} fill={s.interchange ? "#ffd166" : lv ? crowdColor(lv) : "#fff"} stroke={isHl ? "#38f2ff" : LINE_META[s.line].color} strokeWidth={isHl ? 5 : 3} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + i * 0.03, type: "spring", stiffness: 200 }} />
            {isHl && <circle cx={s.x} cy={s.y} r={16} fill="none" stroke="#38f2ff" strokeWidth="2" opacity="0.7" />}
            <text
              x={s.x + (s.line === "aqua" && !s.interchange ? 0 : 14)}
              y={s.line === "aqua" && !s.interchange ? s.y + (aquaPts.indexOf(s as (typeof aquaPts)[number]) % 2 ? 22 : -14) : s.y + 4}
              textAnchor={s.line === "aqua" && !s.interchange ? "middle" : "start"}
              fontSize="11"
              fontWeight={s.interchange || isHl ? 700 : 500}
              fill={isHl ? "#38f2ff" : "rgba(255,255,255,0.85)"}
              fontFamily="Inter, sans-serif"
            >
              {s.name.replace(" (District Court)", "").replace(" (Nashik Phata)", "")}
            </text>
          </g>
        );
      })}
      <g fontFamily="Inter, sans-serif" fontSize="11" fill="rgba(255,255,255,0.7)">
        <rect x="620" y="30" width="250" height="88" rx="12" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.1)" />
        <circle cx="640" cy="52" r="6" fill={LINE_META.purple.color} />
        <text x="654" y="56">Purple Line · PCMC – Swargate (14 st)</text>
        <circle cx="640" cy="76" r="6" fill={LINE_META.aqua.color} />
        <text x="654" y="80">Aqua Line · Vanaz – Ramwadi (16 st)</text>
        <circle cx="640" cy="100" r="6" fill="#ffd166" />
        <text x="654" y="104">Interchange · Civil Court (dashed = underground)</text>
      </g>
    </svg>
  );
}
