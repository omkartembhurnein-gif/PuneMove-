"use client";

import { motion } from "framer-motion";

function polar(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}
function arc(cx: number, cy: number, r: number, a1: number, a2: number) {
  const s = polar(cx, cy, r, a1);
  const e = polar(cx, cy, r, a2);
  const large = a2 - a1 > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

/** Official-style Pune Metro mark: multicolour ring + train front + Devanagari wordmark. */
export function MetroLogo({
  size = 240,
  animate = false,
  dark = true,
  showText = true,
  className = "",
}: {
  size?: number;
  animate?: boolean;
  dark?: boolean;
  showText?: boolean;
  className?: string;
}) {
  const segs: { d: string; stroke: string; id: string }[] = [
    { id: "o", d: arc(200, 200, 120, 148, 250), stroke: "url(#g-orange)" },
    { id: "g", d: arc(200, 200, 120, 250, 322), stroke: "url(#g-green)" },
    { id: "b", d: arc(200, 200, 120, 322, 420), stroke: "url(#g-blue)" },
    { id: "p", d: arc(200, 200, 120, 60, 73), stroke: "#7b2d8e" },
    { id: "m", d: arc(200, 200, 120, 107, 148), stroke: "url(#g-magenta)" },
  ];
  const textFill = dark ? "#ffffff" : "#1f1f1f";
  const P = animate ? motion.path : "path";
  const G = animate ? motion.g : "g";
  const T = animate ? motion.text : "text";
  return (
    <svg viewBox="0 0 400 400" width={size} height={size} className={className} role="img" aria-label="Pune Metro">
      <defs>
        <linearGradient id="g-orange" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#f58220" />
          <stop offset="1" stopColor="#f7a21b" />
        </linearGradient>
        <linearGradient id="g-green" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8cc63f" />
          <stop offset="1" stopColor="#1f8f3b" />
        </linearGradient>
        <linearGradient id="g-blue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#29abe2" />
          <stop offset="1" stopColor="#1b5fb4" />
        </linearGradient>
        <linearGradient id="g-magenta" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b0479a" />
          <stop offset="1" stopColor="#7b2d8e" />
        </linearGradient>
        <linearGradient id="g-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f58220" />
          <stop offset="0.5" stopColor="#b0479a" />
          <stop offset="1" stopColor="#29abe2" />
        </linearGradient>
        <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {segs.map((s, i) => (
        <P
          key={s.id}
          d={s.d}
          stroke={s.stroke}
          strokeWidth={28}
          fill="none"
          strokeLinecap="butt"
          filter={dark ? "url(#glow)" : undefined}
          {...(animate
            ? { initial: { pathLength: 0, opacity: 0 }, animate: { pathLength: 1, opacity: 1 }, transition: { duration: 0.9, delay: 0.15 + i * 0.18, ease: "easeInOut" } }
            : {})}
        />
      ))}
      <G {...(animate ? { initial: { scale: 0, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: "spring", stiffness: 180, damping: 14, delay: 1.1 }, style: { transformOrigin: "200px 210px" } } : {})}>
        <path d="M150 170 Q150 140 180 140 H220 Q250 140 250 170 V238 Q250 258 230 258 H170 Q150 258 150 238 Z" fill="url(#g-body)" />
        <rect x="170" y="150" width="60" height="10" rx="5" fill="#fff" />
        <path d="M166 172 Q166 166 172 166 H228 Q234 166 234 172 L230 208 Q229 214 223 214 H177 Q171 214 170 208 Z" fill="#fff" />
        <circle cx="176" cy="236" r="9" fill="#fff" />
        <circle cx="224" cy="236" r="9" fill="#fff" />
        <rect x="168" y="258" width="22" height="70" fill="#7b2d8e" />
        <rect x="210" y="258" width="22" height="70" fill="#1b5fb4" />
      </G>
      {showText && (
        <>
          <T
            x="200"
            y="52"
            textAnchor="middle"
            fontFamily="'Noto Sans Devanagari', 'Mangal', sans-serif"
            fontWeight={700}
            fontSize="34"
            fill={textFill}
            {...(animate ? { initial: { opacity: 0, y: 40 }, animate: { opacity: 1, y: 52 }, transition: { delay: 1.5, duration: 0.6 } } : {})}
          >
            महा मेट्रो
          </T>
          <T
            x="200"
            y="378"
            textAnchor="middle"
            fontFamily="'Space Grotesk', 'Inter', sans-serif"
            fontWeight={700}
            fontStyle="italic"
            fontSize="36"
            letterSpacing="2"
            fill={textFill}
            {...(animate ? { initial: { opacity: 0, y: 392 }, animate: { opacity: 1, y: 378 }, transition: { delay: 1.7, duration: 0.6 } } : {})}
          >
            PUNE METRO
          </T>
        </>
      )}
    </svg>
  );
}

/** Badge-style Pune Metro · Maha Metro logo (purple disc, teal swoosh, train). */
export function MetroBadge({ size = 220, animate = false, className = "" }: { size?: number; animate?: boolean; className?: string }) {
  const G = animate ? motion.g : "g";
  return (
    <svg viewBox="0 0 400 400" width={size} height={size} className={className} role="img" aria-label="Pune Metro · Maha Metro">
      <defs>
        <radialGradient id="bg-purple" cx="40%" cy="30%" r="80%">
          <stop offset="0" stopColor="#a03ea8" />
          <stop offset="0.6" stopColor="#7b2d8e" />
          <stop offset="1" stopColor="#4a1560" />
        </radialGradient>
        <linearGradient id="teal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38d9f5" />
          <stop offset="1" stopColor="#1192b3" />
        </linearGradient>
        <clipPath id="disc">
          <circle cx="200" cy="200" r="150" />
        </clipPath>
        <filter id="badge-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="10" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <G {...(animate ? { initial: { scale: 0.6, opacity: 0, rotate: -20 }, animate: { scale: 1, opacity: 1, rotate: 0 }, transition: { type: "spring", stiffness: 120, damping: 14 }, style: { transformOrigin: "200px 200px" } } : {})}>
        <path d={arc(200, 200, 168, 95, 262)} stroke="url(#teal)" strokeWidth="18" strokeLinecap="round" fill="none" filter="url(#badge-glow)" />
        <circle cx="200" cy="200" r="150" fill="url(#bg-purple)" stroke="#fff" strokeWidth="6" />
        <g clipPath="url(#disc)">
          <path d="M40 300 Q200 250 370 300 L370 360 L40 360 Z" fill="url(#teal)" />
          <path d="M60 290 Q200 262 350 296" stroke="#fff" strokeWidth="3" fill="none" opacity="0.7" />
        </g>
      </G>
      <G {...(animate ? { initial: { x: -160, opacity: 0 }, animate: { x: 0, opacity: 1 }, transition: { delay: 0.5, type: "spring", stiffness: 70, damping: 16 } } : {})}>
        <path d="M110 236 L250 222 L250 270 L110 276 Z" fill="#f4f7ff" />
        <path d="M250 222 L298 212 Q318 210 320 230 L320 262 Q320 272 308 272 L250 270 Z" fill="#ffffff" />
        <path d="M262 226 L300 218 Q310 217 310 228 L310 246 L262 249 Z" fill="#1ba3c6" />
        <path d="M110 256 L250 250 L250 258 L110 264 Z" fill="#8e2c8c" />
        <path d="M110 246 L250 240 L250 244 L110 250 Z" fill="#1ba3c6" />
        {[122, 146, 170, 194, 218].map((x) => (
          <rect key={x} x={x} y={229 - (x - 122) * 0.02} width="18" height="12" rx="2" fill="#1ba3c6" />
        ))}
        <path d="M110 276 L308 272 L308 284 L110 286 Z" fill="#0e6f8c" />
        <circle cx="314" cy="258" r="4" fill="#ffd166" />
        <circle cx="300" cy="263" r="3.5" fill="#ffd166" />
        <path d="M100 280 L330 274" stroke="#fff" strokeWidth="2" opacity="0.6" />
      </G>
      <G {...(animate ? { initial: { opacity: 0, y: -10 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.9, duration: 0.6 } } : {})}>
        <text x="200" y="118" textAnchor="middle" fontFamily="'Space Grotesk', 'Inter', sans-serif" fontWeight={800} fontSize="44" fill="#fff" letterSpacing="1">
          PUNE
        </text>
        <text x="200" y="162" textAnchor="middle" fontFamily="'Space Grotesk', 'Inter', sans-serif" fontWeight={800} fontSize="44" fill="#fff" letterSpacing="1">
          METRO
        </text>
        <text x="200" y="188" textAnchor="middle" fontFamily="'Inter', sans-serif" fontWeight={600} fontSize="17" fill="#dff7ff" letterSpacing="3">
          MAHA METRO
        </text>
      </G>
    </svg>
  );
}
