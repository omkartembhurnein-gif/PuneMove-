"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MetroLogo } from "./Logos";
import { useI18n, LANGS, type TKey } from "@/lib/i18n";
import type { PublicUser } from "@/lib/auth";
import { Kbd } from "./ui";
import { IconLogout, IconMenu, NavIcon } from "./Icons";

export const NAV: { href: string; key: TKey; icon: string; color: string }[] = [
  { href: "/dashboard", key: "nav_dashboard", icon: "dashboard", color: "#38bdf8" },
  { href: "/routes", key: "nav_routes", icon: "routes", color: "#1ba3c6" },
  { href: "/live", key: "nav_live", icon: "live", color: "#f26522" },
  { href: "/last-mile", key: "nav_lastmile", icon: "last-mile", color: "#2e9e44" },
  { href: "/crowd", key: "nav_crowd", icon: "crowd", color: "#fbbf24" },
  { href: "/safety", key: "nav_safety", icon: "safety", color: "#e0407f" },
  { href: "/accessibility", key: "nav_access", icon: "accessibility", color: "#3b82f6" },
  { href: "/report", key: "nav_report", icon: "report", color: "#b0479a" },
  { href: "/trip", key: "nav_trip", icon: "trip", color: "#f87171" },
  { href: "/ai", key: "nav_ai", icon: "ai", color: "#a855f7" },
  { href: "/tickets", key: "nav_tickets", icon: "tickets", color: "#f59e0b" },
];

export default function AppShell({ user, children }: { user: PublicUser; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const [clock, setClock] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const tick = () =>
      setClock(
        new Date().toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      );
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Alt + ← / → navigates between feature pages
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input,textarea,select,[contenteditable=true]")) return;
      const idx = NAV.findIndex((n) => pathname === n.href || pathname.startsWith(`${n.href}/`));
      if (idx < 0) return;
      e.preventDefault();
      const next = NAV[(idx + (e.key === "ArrowRight" ? 1 : NAV.length - 1)) % NAV.length];
      router.push(next.href);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pathname, router]);

  const logout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setAuthError("");
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      window.location.replace("/login");
    } catch {
      setAuthError("Could not sign out. Please try again.");
      setSigningOut(false);
    }
  };

  const navList = (
    <nav className="flex flex-col gap-0.5">
      {NAV.map((n) => {
        const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors ${
              active ? "bg-white/[0.08] text-white" : "text-white/60 hover:bg-white/[0.04] hover:text-white/95"
            }`}
          >
            {active && (
              <span
                className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full"
                style={{ background: n.color }}
              />
            )}
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors"
              style={{
                background: active ? `${n.color}22` : "rgba(255,255,255,0.03)",
                color: active ? n.color : "rgba(255,255,255,0.65)",
              }}
            >
              <NavIcon id={n.href} size={16} />
            </span>
            <span className="truncate">{t(n.key)}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="relative min-h-screen">
      <div className="grid-bg pointer-events-none fixed inset-0 opacity-40" />

      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] flex-col border-r border-white/[0.07] bg-[#080c16]/95 p-4 backdrop-blur-xl lg:flex">
        <Link href="/dashboard" className="mb-5 flex items-center gap-3 px-1.5">
          <MetroLogo size={40} showText={false} />
          <div>
            <div className="font-display text-base font-bold leading-none text-white">PuneMove</div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.2em] text-white/45">
              Pune Mobility OS
            </div>
          </div>
        </Link>
        <div className="scrollbar-thin flex-1 overflow-y-auto pr-1">{navList}</div>
        <div className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3 text-[11px] text-white/50">
          <div className="flex items-center justify-between">
            <span>Pune · IST</span>
            <span className="font-mono tabular-nums text-white/80">{clock}</span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-white/40">
            <Kbd>Alt</Kbd>+<Kbd>←</Kbd>
            <Kbd>→</Kbd>
            <span className="ml-1">switch pages</span>
          </div>
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#080c16]/85 backdrop-blur-xl lg:pl-[252px]">
        <div className="flex items-center gap-3 px-4 py-2.5 md:px-6">
          <button
            className="btn-ghost !px-2.5 !py-2 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
          >
            <IconMenu size={18} />
          </button>
          <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
            <MetroLogo size={30} showText={false} />
            <span className="font-display font-bold text-white">PuneMove</span>
          </Link>
          <div className="ml-auto flex items-center gap-2.5">
            <div className="hidden items-center gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5 md:flex">
              {LANGS.map((l) => (
                <button
                  key={l.code}
                  onClick={() => setLang(l.code)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    lang === l.code ? "bg-white/15 text-white" : "text-white/55 hover:text-white"
                  }`}
                >
                  {l.native}
                </button>
              ))}
            </div>
            <select
              className="input !w-auto !py-1.5 !text-xs md:hidden"
              value={lang}
              onChange={(e) => setLang(e.target.value as typeof lang)}
              aria-label={t("language")}
            >
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native}
                </option>
              ))}
            </select>
            <div className="hidden items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 sm:flex">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8e2c8c] to-[#1ba3c6] text-[11px] font-bold text-white">
                {user.displayName.slice(0, 1).toUpperCase()}
              </span>
              <div className="max-w-[130px] leading-tight">
                <div className="truncate text-xs font-medium text-white">{user.displayName}</div>
                <div className="truncate text-[10px] text-white/45">@{user.username}</div>
              </div>
            </div>
            {authError && (
              <span role="alert" className="max-w-40 text-xs text-red-300">
                {authError}
              </span>
            )}
            <button onClick={logout} disabled={signingOut} className="btn-ghost !px-3 !py-1.5 text-xs">
              <IconLogout size={14} className="text-white/60" />
              <span>{signingOut ? "Signing out…" : t("logout")}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/60 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-[268px] overflow-y-auto border-r border-white/10 bg-[#080c16] p-4 lg:hidden"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
            >
              <div className="mb-4 flex items-center gap-2.5">
                <MetroLogo size={36} showText={false} />
                <span className="font-display text-base font-bold text-white">PuneMove</span>
              </div>
              {navList}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main className="relative lg:pl-[252px]">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-7xl px-4 py-7 md:px-8"
        >
          {children}
        </motion.div>
        <footer className="mx-auto max-w-7xl border-t border-white/[0.05] px-4 py-6 text-[11px] leading-relaxed text-white/35 md:px-8">
          PuneMove is an independent urban mobility project and is not an official Maha-Metro / PMPML product. Live
          weather, air quality and river data: Open-Meteo. Road routing & basemaps: OpenStreetMap / OSRM / Esri.
          Satellite imagery & hazards: NASA GIBS / EONET & Esri World Imagery. Congestion and crowd levels are modelled
          indicators combining time-of-day patterns, weather and community reports.
        </footer>
      </main>
    </div>
  );
}
