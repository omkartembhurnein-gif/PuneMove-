"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import PuneMap, { type NasaLayer } from "@/components/PuneMap";
import { TrafficAreaChart, PrecipChart } from "@/components/Charts";
import { PageHeader, StatCard, LevelChip, SectionTitle, Spinner, SourceNote, TiltCard, Reveal } from "@/components/ui";
import { IconRefresh, IconTraffic, IconTrain, IconWaves, IconWeather, IconWind } from "@/components/Icons";
import { useLive, levelColor, timeAgo } from "@/lib/useLive";
import { useI18n } from "@/lib/i18n";
import { REPORT_TYPES } from "@/lib/metro-data";

export default function DashboardPage() {
  const { t } = useI18n();
  const { data, loading, error, reload } = useLive();
  const [nasa, setNasa] = useState<NasaLayer>("none");

  const mapLines = useMemo(
    () =>
      (data?.traffic.corridors ?? []).map((c) => ({
        coords: [c.from, c.to] as [number, number][],
        color: levelColor(c.level),
        weight: 5,
        opacity: 0.78,
      })),
    [data],
  );
  const mapMarkers = useMemo(() => {
    if (!data) return [];
    const crowded = data.crowd.stations
      .filter((s) => s.level !== "Low")
      .slice(0, 8)
      .map((s) => ({
        lat: s.lat,
        lng: s.lng,
        color: levelColor(s.level),
        size: 13,
        pulse: s.level === "High",
        popup: `<b>${s.name}</b><br/>Crowd: ${s.level}`,
      }));
    const reps = data.reports
      .filter((r) => r.status !== "resolved")
      .slice(0, 20)
      .map((r) => ({
        lat: r.lat,
        lng: r.lng,
        color: "#b0479a",
        size: 12,
        popup: `<b>${r.title}</b><br/>${r.area} · ${r.severity} · ▲${r.upvotes}`,
      }));
    const dis = data.disruptions
      .filter((d) => d.lat && d.lng)
      .map((d) => ({
        lat: d.lat!,
        lng: d.lng!,
        color: "#f26522",
        size: 14,
        popup: `<b>${d.title}</b><br/>${d.description}`,
      }));
    return [...crowded, ...reps, ...dis];
  }, [data]);

  const hour = Math.floor(data?.istHour ?? 12);

  return (
    <div>
      <PageHeader
        eyebrow={t("liveCity")}
        title={t("whatsHappening")}
        subtitle={
          data ? (
            <span>
              {t("updated")} {timeAgo(data.updatedAt)} · IST {String(hour).padStart(2, "0")}:
              {String(Math.round((data.istHour % 1) * 60)).padStart(2, "0")} ·{" "}
              {data.isPeak ? t("peak") : t("offPeak")}
            </span>
          ) : (
            t("loading")
          )
        }
        actions={
          <button onClick={reload} className="btn-ghost text-xs" disabled={loading}>
            {loading ? (
              <Spinner />
            ) : (
              <>
                <IconRefresh size={14} />
                <span>{t("refresh")}</span>
              </>
            )}
          </button>
        }
      />
      {error && (
        <div className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label={t("traffic")}
          value={data ? `${data.traffic.index}/100` : "—"}
          sub={data && <LevelChip level={data.traffic.label} />}
          icon={<IconTraffic size={18} />}
          accent="#f26522"
        />
        <StatCard
          label={t("weather")}
          value={data?.weather ? `${Math.round(data.weather.temp)}°C` : "—"}
          sub={
            data?.weather
              ? `${data.weather.description} · ${data.weather.precipitation} mm/h · ${data.weather.humidity}% RH`
              : "Open-Meteo"
          }
          icon={<IconWeather size={18} />}
          accent="#3b82f6"
        />
        <StatCard
          label={t("airQuality")}
          value={data?.air ? `AQI ${data.air.aqi}` : "—"}
          sub={data?.air ? `${data.air.category} · PM2.5 ${data.air.pm25}` : "CAMS"}
          icon={<IconWind size={18} />}
          accent="#2e9e44"
        />
        <StatCard
          label={t("floodRisk")}
          value={data?.flood ? data.flood.risk : "—"}
          sub={
            data?.flood
              ? `${data.flood.dischargeToday} m³/s today · peak ${data.flood.dischargeMax3d}`
              : "GloFAS"
          }
          icon={<IconWaves size={18} />}
          accent="#38bdf8"
        />
        <StatCard
          label={t("metroStatus")}
          value={data ? (data.metroOpen ? t("running") : t("closed")) : "—"}
          sub={data ? `Headway ${data.isPeak ? "~7" : "~10"} min · 29 stations · 2 lines` : ""}
          icon={<IconTrain size={18} />}
          accent="#a855f7"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Map */}
        <div className="xl:col-span-2">
          <SectionTitle
            right={
              <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5 text-[11px]">
                {(["none", "truecolor", "nightlights", "citylights"] as NasaLayer[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => setNasa(l)}
                    className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition ${
                      nasa === l ? "bg-white/15 text-white" : "text-white/50 hover:text-white"
                    }`}
                  >
                    {l === "none"
                      ? "Base Map"
                      : l === "truecolor"
                        ? "NASA MODIS"
                        : l === "nightlights"
                          ? "NASA Night"
                          : "City Lights"}
                  </button>
                ))}
              </div>
            }
          >
            Current traffic & crowd map
          </SectionTitle>
          <PuneMap height={460} lines={mapLines} markers={mapMarkers} nasaLayer={nasa} zoom={12} />
          <div className="mt-2.5 flex flex-wrap gap-4 text-[11px] text-white/55">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-sm bg-[#6ee7a8]" /> Low congestion
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-sm bg-[#ffd166]" /> Medium
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-sm bg-[#ff5a5a]" /> High congestion / crowd
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#b0479a]" /> Community report
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#f26522]" /> Disruption
            </span>
          </div>
          <SourceNote>{data?.traffic.methodology}</SourceNote>
        </div>

        {/* Alerts */}
        <div>
          <SectionTitle right={<span className="chip">{data?.alerts.length ?? 0}</span>}>
            {t("activeDisruptions")}
          </SectionTitle>
          <div className="scrollbar-thin max-h-[500px] space-y-2.5 overflow-y-auto pr-1">
            {!data && <Spinner label={t("loading")} />}
            {data?.alerts.map((a, i) => (
              <div key={i} className="glass rounded-xl p-3.5 transition-colors hover:border-white/[0.15]">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-medium leading-snug text-white">{a.title}</div>
                  <LevelChip level={a.severity === "high" ? "High" : a.severity === "medium" ? "Medium" : "Low"} />
                </div>
                <div className="mt-1.5 text-xs leading-relaxed text-white/60">{a.detail}</div>
                <div className="mt-2 text-[10px] font-medium uppercase tracking-wider text-white/35">
                  {a.kind} · {a.source}
                </div>
              </div>
            ))}
            {data && data.alerts.length === 0 && (
              <div className="glass rounded-xl p-4 text-sm text-white/60">
                No active alerts reported right now.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Reveal>
          <TiltCard className="p-5">
            <SectionTitle>Congestion forecast · today</SectionTitle>
            {data ? <TrafficAreaChart data={data.traffic.hourly} currentHour={hour} /> : <Spinner />}
          </TiltCard>
        </Reveal>
        <Reveal delay={0.08}>
          <TiltCard className="p-5">
            <SectionTitle right={<span className="text-[11px] text-white/40">Open-Meteo</span>}>
              Rain probability · next 24h
            </SectionTitle>
            {data?.weather ? <PrecipChart data={data.weather.hourly} /> : <Spinner />}
            {data?.flood && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-white/60">
                <span>
                  Mutha–Mula basin discharge (GloFAS): {data.flood.dischargeToday} m³/s · 3-day peak{" "}
                  {data.flood.dischargeMax3d} m³/s
                </span>
                <LevelChip level={data.flood.risk} />
              </div>
            )}
          </TiltCard>
        </Reveal>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Reveal>
          <SectionTitle
            right={
              <Link href="/crowd" className="text-xs font-medium text-[#38bdf8] hover:underline">
                View all →
              </Link>
            }
          >
            {t("crowdedNow")}
          </SectionTitle>
          <div className="space-y-2">
            {data?.crowd.stations.slice(0, 6).map((s) => (
              <div key={s.id} className="glass flex items-center justify-between rounded-xl px-3.5 py-2.5">
                <div className="min-w-0 pr-2">
                  <div className="truncate text-sm font-medium text-white">{s.name}</div>
                  <div className="text-[11px] text-white/45">
                    {s.line} Line{s.reportsNearby ? ` · ${s.reportsNearby} report(s)` : ""}
                  </div>
                </div>
                <LevelChip level={s.level} />
              </div>
            ))}
            {data?.traffic.corridors.slice(0, 3).map((c) => (
              <div key={c.id} className="glass flex items-center justify-between rounded-xl px-3.5 py-2.5">
                <div className="min-w-0 pr-2">
                  <div className="truncate text-sm font-medium text-white">{c.name}</div>
                  <div className="text-[11px] text-white/45">Road · +{c.delayMin} min delay</div>
                </div>
                <LevelChip level={c.level} />
              </div>
            ))}
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <SectionTitle
            right={
              <Link href="/routes" className="text-xs font-medium text-[#38bdf8] hover:underline">
                Plan →
              </Link>
            }
          >
            {t("bestRoutes")}
          </SectionTitle>
          <div className="space-y-2">
            {data?.bestRoutes.map((r) => (
              <div key={r.title} className="glass rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-white">{r.title}</div>
                  <span className="chip text-[#38bdf8]">{r.tag}</span>
                </div>
                <div className="mt-1 text-xs leading-relaxed text-white/60">{r.detail}</div>
              </div>
            ))}
          </div>
        </Reveal>
        <Reveal delay={0.16}>
          <SectionTitle
            right={
              <Link href="/report" className="text-xs font-medium text-[#38bdf8] hover:underline">
                Report →
              </Link>
            }
          >
            {t("communityIssues")}
          </SectionTitle>
          <div className="space-y-2">
            {data?.reports.slice(0, 6).map((r) => (
              <div key={r.id} className="glass rounded-xl p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-medium text-white">
                    <span className="mr-1 text-xs text-white/60">
                      [{REPORT_TYPES.find((x) => x.id === r.type)?.label ?? r.type}]
                    </span>
                    {r.title}
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-white/55">▲ {r.upvotes}</span>
                </div>
                <div className="mt-1 text-[11px] text-white/45">
                  {r.area} · {timeAgo(r.createdAt)} · {r.status}
                </div>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </div>
  );
}
