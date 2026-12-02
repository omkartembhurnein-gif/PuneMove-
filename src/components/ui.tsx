"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import type { CrowdLevel } from "@/lib/routing";

export function Reveal({
  children,
  delay = 0,
  className = "",
  y = 14,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Clean architectural surface card with subtle border highlight on hover. */
export function TiltCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
  intensity?: number;
  glow?: boolean;
}) {
  return (
    <div
      className={`glass relative rounded-2xl transition-colors duration-200 hover:border-white/[0.15] ${className}`}
    >
      {children}
    </div>
  );
}

export function LevelChip({ level, prefix }: { level: CrowdLevel | string; prefix?: string }) {
  const lv = (level === "Low" || level === "Medium" || level === "High" ? level : "Medium") as CrowdLevel;
  return (
    <span className={`chip level-${lv} whitespace-nowrap`}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          lv === "Low" ? "bg-emerald-400" : lv === "Medium" ? "bg-amber-400" : "bg-red-400"
        } ${lv === "High" ? "pulse-dot" : ""}`}
      />
      {prefix ? `${prefix} · ` : ""}
      {level}
    </span>
  );
}

export function SeverityChip({ severity }: { severity: string }) {
  const map: Record<string, string> = { low: "Low", medium: "Medium", high: "High" };
  return <LevelChip level={map[severity] ?? "Medium"} />;
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  accent = "#1ba3c6",
  children,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  accent?: string;
  children?: ReactNode;
}) {
  return (
    <div className="glass flex h-full flex-col justify-between rounded-2xl p-4 transition-colors duration-200 hover:border-white/[0.15]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-white/50">{label}</div>
          <div className="mt-1.5 whitespace-nowrap font-display text-2xl font-bold tracking-tight tabular-nums text-white">
            {value}
          </div>
        </div>
        {icon && (
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
            style={{
              background: `${accent}1a`,
              border: `1px solid ${accent}40`,
              color: accent,
            }}
          >
            {icon}
          </div>
        )}
      </div>
      {sub && <div className="mt-2.5 text-xs leading-snug text-white/55">{sub}</div>}
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 border-b border-white/[0.06] pb-6 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && (
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#38bdf8]">
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-2xl font-bold tracking-tight text-white md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-white/55">{subtitle}</p>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-display text-base font-semibold tracking-tight text-white">{children}</h2>
      {right}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2.5 text-sm text-white/60">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-[#38bdf8]" />
      {label}
    </div>
  );
}

export function SourceNote({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-[11px] leading-relaxed text-white/40">{children}</p>;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`shimmer rounded-xl ${className}`} />;
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-white/15 bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-white/75">
      {children}
    </kbd>
  );
}
