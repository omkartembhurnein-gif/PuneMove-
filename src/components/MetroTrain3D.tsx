"use client";

import { useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

const L = 340; // car length
const H = 118; // car height
const D = 84; // car depth

function Car({ index, first, last, line }: { index: number; first: boolean; last: boolean; line: "purple" | "aqua" }) {
  const band = line === "purple" ? "linear-gradient(90deg,#8e2c8c,#b0479a)" : "linear-gradient(90deg,#1192b3,#38d9f5)";
  // A plain render helper (not a nested component): a component declared inside Car would be re-created
  // on every render, remounting its whole subtree and tripping React's static-components lint rule.
  const renderSide = (mirror = false) => (
    <div
      className="absolute left-0 top-0 overflow-hidden rounded-[14px]"
      style={{
        width: L,
        height: H,
        transform: mirror ? `translateZ(${-D / 2}px) rotateY(180deg)` : `translateZ(${D / 2}px)`,
        backfaceVisibility: "hidden",
        background: "linear-gradient(180deg,#f7f9ff 0%,#dfe6f5 38%,#c4cee3 60%,#aab5cc 100%)",
        boxShadow: "inset 0 -10px 20px rgba(0,0,0,0.25), inset 0 2px 0 rgba(255,255,255,0.8)",
      }}
    >
      {/* window band */}
      <div className="absolute left-3 right-3 top-[22px] h-[42px] rounded-md" style={{ background: "linear-gradient(180deg,#0b1a2b,#17324f 60%,#2b4e73)", boxShadow: "inset 0 0 12px rgba(56,242,255,0.35)" }}>
        <div className="absolute inset-x-0 top-1 h-[10px]" style={{ background: "linear-gradient(90deg,transparent,rgba(255,255,255,0.35),transparent)" }} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="absolute top-[6px] h-[30px] w-[2px] bg-[#9fb4cf]/40" style={{ left: `${(i + 1) * 14.2}%` }} />
        ))}
        {/* passengers glow */}
        {[12, 38, 64, 86].map((p, i) => (
          <div key={i} className="absolute top-[12px] h-[20px] w-[10px] rounded-full" style={{ left: `${p}%`, background: "rgba(255,230,180,0.35)", filter: "blur(2px)", opacity: (index + i) % 2 ? 0.8 : 0.4 }} />
        ))}
      </div>
      {/* doors */}
      {[0.22, 0.72].map((p, i) => (
        <div key={i} className="absolute top-[18px] h-[82px] w-[46px] rounded-md" style={{ left: `${p * 100}%`, border: "2px solid rgba(90,105,130,0.6)", background: "linear-gradient(180deg,rgba(255,255,255,0.1),rgba(0,0,0,0.05))" }}>
          <div className="absolute left-1/2 top-0 h-full w-[2px] -translate-x-1/2 bg-[#5a6982]/70" />
          <div className="absolute left-2 right-2 top-[8px] h-[36px] rounded-sm" style={{ background: "linear-gradient(180deg,#0b1a2b,#2b4e73)" }} />
        </div>
      ))}
      {/* livery band */}
      <div className="absolute inset-x-0 top-[70px] h-[14px]" style={{ background: band, boxShadow: "0 0 16px rgba(56,242,255,0.25)" }} />
      <div className="absolute inset-x-0 top-[86px] h-[4px] bg-[#8e2c8c]/70" />
      {/* skirt */}
      <div className="absolute inset-x-0 bottom-0 h-[14px]" style={{ background: "linear-gradient(180deg,#5b6578,#2b3140)" }} />
      {/* bogies */}
      {[14, L - 94].map((x, i) => (
        <div key={i} className="absolute bottom-[-10px] h-[22px] w-[80px] rounded-b-xl" style={{ left: x, background: "linear-gradient(180deg,#2a2f3b,#0f1218)" }}>
          <div className="absolute bottom-[-2px] left-2 h-[14px] w-[14px] rounded-full bg-[#111]" style={{ boxShadow: "inset 0 0 0 3px #3a414f" }} />
          <div className="absolute bottom-[-2px] right-2 h-[14px] w-[14px] rounded-full bg-[#111]" style={{ boxShadow: "inset 0 0 0 3px #3a414f" }} />
        </div>
      ))}
      <div className="absolute right-4 top-[104px] text-[9px] font-bold tracking-[0.3em] text-[#3b4556]">PUNE METRO · {line === "purple" ? "PURPLE" : "AQUA"} LINE</div>
    </div>
  );
  return (
    <div className="preserve-3d relative" style={{ width: L, height: H }}>
      {renderSide()}
      {renderSide(true)}
      {/* roof */}
      <div
        className="absolute left-0"
        style={{ width: L, height: D, top: -D / 2, transform: "rotateX(90deg)", background: "linear-gradient(90deg,#aab5cc,#dfe6f5 30%,#eef2fb 50%,#dfe6f5 70%,#aab5cc)", borderRadius: 14, boxShadow: "inset 0 0 20px rgba(0,0,0,0.15)" }}
      >
        <div className="absolute left-[30%] right-[30%] top-[30%] h-[40%] rounded-md bg-[#8b95a8]/60" />
        {index === 1 && <div className="absolute left-[48%] top-[-14px] h-[14px] w-[4px] bg-[#333]" />}
      </div>
      {/* nose (front) */}
      {first && (
        <div
          className="absolute top-0 overflow-hidden rounded-[18px]"
          style={{ width: D, height: H, left: -D / 2, transform: "rotateY(-90deg)", background: "linear-gradient(180deg,#f7f9ff,#c4cee3 70%,#2b3140 100%)", boxShadow: "inset 0 0 20px rgba(0,0,0,0.2)" }}
        >
          <div className="absolute left-2 right-2 top-3 h-[46px] rounded-[10px]" style={{ background: "linear-gradient(180deg,#07111f,#143152 60%,#2b4e73)", boxShadow: "inset 0 0 14px rgba(56,242,255,0.5)" }}>
            <div className="absolute inset-x-1 top-1 h-[10px] rounded" style={{ background: "linear-gradient(90deg,transparent,rgba(255,255,255,0.4),transparent)" }} />
          </div>
          <div className="absolute left-2 right-2 top-[62px] flex h-[12px] items-center justify-center rounded-sm bg-black text-[7px] font-bold tracking-widest text-orange-400" style={{ textShadow: "0 0 6px #f26522" }}>
            {line === "purple" ? "SWARGATE" : "RAMWADI"}
          </div>
          <div className="absolute inset-x-0 top-[78px] h-[8px]" style={{ background: band }} />
          {[10, D - 24].map((x, i) => (
            <div key={i} className="absolute top-[92px] h-[12px] w-[14px] rounded-full bg-[#fff6d6]" style={{ left: x, boxShadow: "0 0 18px 6px rgba(255,240,200,0.9), 0 0 40px 14px rgba(255,220,150,0.5)" }} />
          ))}
          <div className="absolute inset-x-0 bottom-0 h-[10px] bg-[#1d222c]" />
        </div>
      )}
      {/* tail */}
      {last && (
        <div
          className="absolute top-0 overflow-hidden rounded-[18px]"
          style={{ width: D, height: H, left: L - D / 2, transform: "rotateY(90deg)", background: "linear-gradient(180deg,#f7f9ff,#c4cee3 70%,#2b3140 100%)" }}
        >
          <div className="absolute left-2 right-2 top-3 h-[46px] rounded-[10px]" style={{ background: "linear-gradient(180deg,#07111f,#143152)" }} />
          <div className="absolute inset-x-0 top-[78px] h-[8px]" style={{ background: band }} />
          {[10, D - 24].map((x, i) => (
            <div key={i} className="absolute top-[92px] h-[10px] w-[14px] rounded-full bg-[#ff4d4d]" style={{ left: x, boxShadow: "0 0 14px 4px rgba(255,70,70,0.8)" }} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function MetroTrain3D({
  onDone,
  duration = 6,
  line = "purple",
  cars = 3,
  className = "",
}: {
  onDone?: () => void;
  duration?: number;
  line?: "purple" | "aqua";
  cars?: number;
  className?: string;
}) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [6, -6]), { stiffness: 60, damping: 20 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-8, 8]), { stiffness: 60, damping: 20 });
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mx.set((e.clientX / window.innerWidth) * 2 - 1);
      my.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [mx, my]);

  const totalW = cars * (L + 14);
  return (
    <div className={`scene-3d relative h-[340px] w-full overflow-hidden ${className}`}>
      {/* light haze */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(60% 50% at 50% 70%, rgba(27,163,198,0.18), transparent 70%)" }} />
      {/* track */}
      <div className="track absolute bottom-[58px] left-[-10%] right-[-10%] h-[20px] opacity-70" />
      <div className="absolute bottom-[52px] left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#38f2ff]/60 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-[52px]" style={{ background: "linear-gradient(180deg, rgba(56,242,255,0.08), transparent)" }} />
      <motion.div className="preserve-3d absolute left-0 top-[70px] h-full w-full" style={{ rotateX: rx, rotateY: ry }}>
        <motion.div
          className="preserve-3d absolute top-0"
          style={{ width: totalW, height: H, rotateY: 28 }}
          initial={{ x: "115vw" }}
          animate={{ x: ["115vw", "-5vw", `-${totalW + 400}px`], y: [0, -2, 0] }}
          transition={{ duration, times: [0, 0.55, 1], ease: ["easeOut", "easeIn"] }}
          onAnimationComplete={onDone}
        >
          <div className="preserve-3d flex items-start gap-[14px]">
            {Array.from({ length: cars }).map((_, i) => (
              <Car key={i} index={i} first={i === 0} last={i === cars - 1} line={line} />
            ))}
          </div>
          {/* headlight cone */}
          <div className="absolute top-[86px] h-[60px] w-[520px] origin-right" style={{ left: -560, background: "linear-gradient(270deg, rgba(255,240,200,0.45), rgba(255,240,200,0.08) 60%, transparent)", clipPath: "polygon(100% 20%, 0 -40%, 0 140%, 100% 80%)", filter: "blur(2px)" }} />
          {/* ground shadow */}
          <div className="absolute left-[-20px] right-[-20px] top-[112px] h-[40px] rounded-[50%] bg-black/60" style={{ filter: "blur(14px)", transform: "translateZ(-40px)" }} />
          {/* reflection */}
          <div className="absolute left-0 top-[132px] opacity-25" style={{ width: totalW, height: H, transform: "scaleY(-1) translateZ(0)", maskImage: "linear-gradient(180deg, transparent 40%, #000)", WebkitMaskImage: "linear-gradient(180deg, transparent 40%, #000)" }}>
            <div className="flex gap-[14px]">
              {Array.from({ length: cars }).map((_, i) => (
                <div key={i} className="rounded-[14px]" style={{ width: L, height: H, background: "linear-gradient(180deg,#dfe6f5,#aab5cc)" }} />
              ))}
            </div>
          </div>
        </motion.div>
      </motion.div>
      {/* speed lines */}
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.div
          key={i}
          className="absolute h-[2px] rounded-full bg-gradient-to-r from-transparent via-white/50 to-transparent"
          style={{ top: 80 + i * 36, width: 180 + i * 40 }}
          initial={{ x: "110vw", opacity: 0 }}
          animate={{ x: "-40vw", opacity: [0, 0.8, 0] }}
          transition={{ duration: 1.2 + i * 0.2, delay: 0.6 + i * 0.35, repeat: Math.ceil(duration / 1.5), ease: "linear" }}
        />
      ))}
    </div>
  );
}
