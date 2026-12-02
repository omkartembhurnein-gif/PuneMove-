"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import PuneMap from "@/components/PuneMap";
import { ReportPie, CompareBars } from "@/components/Charts";
import { PageHeader, LevelChip, SectionTitle, Spinner, SourceNote, TiltCard, Reveal } from "@/components/ui";
import { IconLocate } from "@/components/Icons";
import { useI18n } from "@/lib/i18n";
import { REPORT_TYPES } from "@/lib/metro-data";
import type { Report } from "@/db/schema";
import { timeAgo } from "@/lib/useLive";

export default function ReportPage() {
  const { t } = useI18n();
  const [reports, setReports] = useState<Report[]>([]);
  const [byType, setByType] = useState<Record<string, number>>({});
  const [byArea, setByArea] = useState<Record<string, number>>({});
  const [type, setType] = useState(REPORT_TYPES[0].id);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [severity, setSeverity] = useState("medium");
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [area, setArea] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [filter, setFilter] = useState("all");
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/reports", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Could not load reports.");
      setReports(j.reports ?? []);
      setByType(j.byType ?? {});
      setByArea(j.byArea ?? {});
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reports", { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Could not load reports.");
        if (!cancelled) {
          setReports(j.reports ?? []);
          setByType(j.byType ?? {});
          setByArea(j.byArea ?? {});
        }
      })
      .catch((e) => {
        if (!cancelled) setMsg((e as Error).message);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin) {
      setMsg("Tap the map or use GPS to set the location.");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title,
          description: desc,
          severity,
          lat: pin[0],
          lng: pin[1],
          area,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setMsg("Report submitted — it now appears on the live dashboard and safety map.");
      setTitle("");
      setDesc("");
      setPin(null);
      void load();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const upvote = async (id: number) => {
    try {
      const r = await fetch("/api/reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "upvote" }),
      });
      if (!r.ok) setMsg((await r.json().catch(() => ({}))).error ?? "Could not record your vote.");
    } catch {
      setMsg("Network error — your vote was not recorded.");
    }
    void load();
  };

  const gps = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => setPin([p.coords.latitude, p.coords.longitude]),
      () => setMsg("Location permission denied — tap the map instead."),
    );

  const list = useMemo(() => reports.filter((r) => filter === "all" || r.type === filter), [reports, filter]);
  const pie = Object.entries(byType).map(([k, v]) => ({
    name: REPORT_TYPES.find((x) => x.id === k)?.label ?? k,
    value: v,
  }));
  const areas = Object.entries(byArea)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, value]) => ({ name, value }));

  return (
    <div>
      <PageHeader
        eyebrow={t("nav_report")}
        title={t("reportTitle")}
        subtitle="Report broken roads, missing buses, overcrowding, blocked footpaths, broken streetlights or unsafe spots. Reports feed the live dashboard, crowd model and safety map."
      />
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="xl:col-span-2">
          <TiltCard className="p-5">
            <form onSubmit={submit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {REPORT_TYPES.map((rt) => (
                  <button
                    type="button"
                    key={rt.id}
                    onClick={() => setType(rt.id)}
                    className={`cursor-pointer rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition ${
                      type === rt.id
                        ? "border-[#38bdf8]/60 bg-[#38bdf8]/12 text-white"
                        : "border-white/[0.08] bg-white/[0.025] text-white/70 hover:bg-white/[0.06]"
                    }`}
                  >
                    {rt.label}
                  </button>
                ))}
              </div>
              <input
                className="input"
                placeholder="Short title (e.g. Deep pothole near Nal Stop signal)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                minLength={4}
              />
              <textarea
                className="input min-h-[80px]"
                placeholder={t("describe")}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
                <select className="input" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                  <option value="low">
                    {t("severity")}: {t("low")}
                  </option>
                  <option value="medium">
                    {t("severity")}: {t("medium")}
                  </option>
                  <option value="high">
                    {t("severity")}: {t("high")}
                  </option>
                </select>
                <input
                  className="input"
                  placeholder="Area (optional)"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={gps} className="btn-ghost flex-1 text-xs">
                  <IconLocate size={14} />
                  <span>{t("useMyLocation")}</span>
                </button>
                <div className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2 font-mono text-xs text-white/60">
                  {pin ? `${pin[0].toFixed(4)}, ${pin[1].toFixed(4)}` : "Tap map to pin"}
                </div>
              </div>
              <button className="btn-primary w-full" disabled={busy}>
                {busy ? "Submitting…" : t("submitReport")}
              </button>
              <AnimatePresence>
                {msg && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/85"
                  >
                    {msg}
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
          </TiltCard>
          <div className="mt-4 grid gap-4">
            <Reveal>
              <TiltCard className="p-4">
                <SectionTitle>Issues by category</SectionTitle>
                {pie.length ? (
                  <ReportPie data={pie} />
                ) : loaded ? (
                  <div className="text-xs text-white/45">No reports yet.</div>
                ) : (
                  <Spinner />
                )}
              </TiltCard>
            </Reveal>
            <Reveal>
              <TiltCard className="p-4">
                <SectionTitle>Recurring problem hotspots</SectionTitle>
                {areas.length ? (
                  <CompareBars data={areas} color="#b0479a" height={220} />
                ) : loaded ? (
                  <div className="text-xs text-white/45">No hotspots yet.</div>
                ) : (
                  <Spinner />
                )}
                <SourceNote>
                  Aggregated from citizen reports in this app. Export-ready via GET /api/reports.
                </SourceNote>
              </TiltCard>
            </Reveal>
          </div>
        </div>
        <div className="xl:col-span-3">
          <SectionTitle right={<span className="text-xs text-white/50">Click the map to pin a location</span>}>
            Report map
          </SectionTitle>
          <PuneMap
            height={400}
            onClick={(lat, lng) => setPin([lat, lng])}
            markers={[
              ...reports
                .filter((r) => r.status !== "resolved")
                .map((r) => ({
                  lat: r.lat,
                  lng: r.lng,
                  color: r.severity === "high" ? "#ff5a5a" : r.severity === "medium" ? "#ffd166" : "#6ee7a8",
                  size: 14,
                  popup: `<b>${r.title}</b><br/>${r.area} · ${r.severity} · ▲${r.upvotes}<br/><i>${r.description}</i>`,
                })),
              ...(pin ? [{ lat: pin[0], lng: pin[1], color: "#38bdf8", label: "New report", pulse: true, size: 17 }] : []),
            ]}
          />
          <div className="mt-4">
            <SectionTitle
              right={
                <select
                  className="input !w-auto !py-1 !text-xs"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">All types</option>
                  {REPORT_TYPES.map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.label}
                    </option>
                  ))}
                </select>
              }
            >
              Recent reports ({list.length})
            </SectionTitle>
            <div className="scrollbar-thin max-h-[520px] space-y-2 overflow-y-auto pr-1">
              {list.map((r) => (
                <div key={r.id} className="glass rounded-xl p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-white">
                        <span className="mr-1.5 text-xs font-normal text-[#38bdf8]">
                          [{REPORT_TYPES.find((x) => x.id === r.type)?.label ?? r.type}]
                        </span>
                        {r.title}
                      </div>
                      {r.description && <div className="mt-1 text-xs text-white/60">{r.description}</div>}
                      <div className="mt-1.5 text-[11px] text-white/40">
                        {r.area} · by {r.reporter} · {timeAgo(r.createdAt)} · {r.status}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <LevelChip level={r.severity === "high" ? "High" : r.severity === "medium" ? "Medium" : "Low"} />
                      <button
                        onClick={() => upvote(r.id)}
                        className="chip cursor-pointer tabular-nums hover:border-[#38bdf8]/50"
                      >
                        ▲ {r.upvotes}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
