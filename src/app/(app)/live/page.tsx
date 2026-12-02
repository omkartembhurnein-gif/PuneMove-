"use client";

import { useMemo, useState } from "react";
import PuneMap, { type NasaLayer } from "@/components/PuneMap";
import { PageHeader, LevelChip, SectionTitle, Spinner, SourceNote, TiltCard, SeverityChip, Reveal } from "@/components/ui";
import { IconRefresh } from "@/components/Icons";
import { useLive, levelColor, timeAgo } from "@/lib/useLive";
import { useI18n } from "@/lib/i18n";
import { LINE_META, ALL_STATIONS, METRO_FACTS } from "@/lib/metro-data";

type ModeFilter = "all" | "metro" | "bus" | "road";

export default function LivePage() {
  const { t } = useI18n();
  const { data, loading, reload } = useLive(45_000);
  const [filter, setFilter] = useState<ModeFilter>("all");
  const [nasa, setNasa] = useState<NasaLayer>("none");
  const [satStation, setSatStation] = useState("civil-court");
  const [satKey, setSatKey] = useState(0);
  const [satFailed, setSatFailed] = useState(false);

  const station = ALL_STATIONS.find((s) => s.id === satStation)!;
  const alerts = useMemo(
    () =>
      (data?.alerts ?? []).filter(
        (a) =>
          filter === "all" ||
          (filter === "road"
            ? ["construction", "accident", "closure", "weather", "flood"].includes(a.kind)
            : a.kind === filter || a.kind === "transit"),
      ),
    [data, filter],
  );
  const hour = Math.floor(data?.istHour ?? 12);

  return (
    <div>
      <PageHeader
        eyebrow={t("nav_live")}
        title="Live traffic & transit updates"
        subtitle="Delays, congestion corridors, rain and river conditions, NASA hazard events and metro line status — refreshed every 45 seconds."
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

      {/* Line status */}
      <div className="grid gap-4 md:grid-cols-3">
        {(["purple", "aqua", "pink"] as const).map((l, i) => {
          const m = LINE_META[l];
          const running = l === "pink" ? null : data?.metroOpen;
          return (
            <Reveal key={l} delay={i * 0.06}>
              <TiltCard className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} />
                    <span className="font-display font-semibold text-white">{m.name}</span>
                  </div>
                  {running === null ? (
                    <span className="chip text-[#e0407f]">Phased</span>
                  ) : running ? (
                    <span className="chip level-Low">Normal service</span>
                  ) : (
                    <span className="chip level-Medium">Closed</span>
                  )}
                </div>
                <div className="mt-2 text-xs text-white/65">
                  {m.from} → {m.to} · {m.stations} stations · {m.lengthKm} km · ~{m.endToEndMinutes} min
                </div>
                <div className="mt-1.5 text-[11px] text-white/45">{m.status}</div>
                {running !== null && (
                  <div className="mt-2 text-[11px] text-white/45">
                    Headway {data?.isPeak ? `~${METRO_FACTS.peakHeadwayMin}` : `${METRO_FACTS.offPeakHeadwayMin}–15`} min ·{" "}
                    {METRO_FACTS.firstTrain}–{METRO_FACTS.lastTrain}
                  </div>
                )}
              </TiltCard>
            </Reveal>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        {/* corridors */}
        <div className="xl:col-span-3">
          <SectionTitle
            right={
              <span className="text-xs tabular-nums text-white/50">
                index {data?.traffic.index ?? "—"}/100 · ×{data?.traffic.factor ?? "—"}
              </span>
            }
          >
            Road corridors · congestion & delay
          </SectionTitle>
          <div className="glass overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-white/[0.03] text-left text-[11px] font-medium uppercase tracking-wider text-white/45">
                <tr>
                  <th className="px-4 py-2.5">Corridor</th>
                  <th className="px-4 py-2.5">Level</th>
                  <th className="px-4 py-2.5">Delay</th>
                  <th className="px-4 py-2.5">Reports</th>
                  <th className="w-36 px-4 py-2.5">Index</th>
                </tr>
              </thead>
              <tbody>
                {data?.traffic.corridors.map((c) => (
                  <tr key={c.id} className="border-t border-white/[0.05]">
                    <td className="px-4 py-2.5 font-medium text-white">{c.name}</td>
                    <td className="px-4 py-2.5">
                      <LevelChip level={c.level} />
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-white/70">+{c.delayMin} min</td>
                    <td className="px-4 py-2.5 tabular-nums text-white/70">{c.reportsNearby || "—"}</td>
                    <td className="px-4 py-2.5">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${c.index}%`, background: levelColor(c.level) }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceNote>{data?.traffic.methodology}</SourceNote>

          <div className="mt-6">
            <SectionTitle
              right={
                <div className="flex gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5 text-[11px]">
                  {(["all", "metro", "bus", "road"] as ModeFilter[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setFilter(f)}
                      className={`cursor-pointer rounded-md px-2.5 py-1 font-medium capitalize transition ${
                        filter === f ? "bg-white/15 text-white" : "text-white/50 hover:text-white"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              }
            >
              Delays, cancellations, closures & disruptions
            </SectionTitle>
            <div className="space-y-2">
              {alerts.map((a, i) => (
                <div key={i} className="glass flex items-start justify-between gap-3 rounded-xl p-3.5">
                  <div>
                    <div className="text-sm font-semibold text-white">{a.title}</div>
                    <div className="mt-0.5 text-xs leading-relaxed text-white/60">{a.detail}</div>
                    <div className="mt-1.5 text-[10px] uppercase tracking-wider text-white/35">
                      {a.kind} · {a.source}
                    </div>
                  </div>
                  <SeverityChip severity={a.severity} />
                </div>
              ))}
              {data && alerts.length === 0 && (
                <div className="glass rounded-xl p-4 text-sm text-white/60">
                  No {filter === "all" ? "" : filter} disruptions reported right now.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* right column */}
        <div className="space-y-6 xl:col-span-2">
          <TiltCard className="p-4">
            <SectionTitle right={<span className="text-[11px] text-white/40">Open-Meteo</span>}>
              Weather · flooding
            </SectionTitle>
            {data?.weather ? (
              <div className="grid grid-cols-2 gap-2.5 text-sm">
                <Info k="Condition" v={data.weather.description} />
                <Info k="Temp" v={`${data.weather.temp}°C`} />
                <Info k="Rain" v={`${data.weather.precipitation} mm/h`} />
                <Info k="Wind" v={`${data.weather.wind} km/h`} />
                <Info k="Visibility" v={data.weather.visibilityKm !== null ? `${data.weather.visibilityKm} km` : "—"} />
                <Info k="Humidity" v={`${data.weather.humidity}%`} />
                {data.flood && (
                  <Info k="River discharge" v={`${data.flood.dischargeToday} m³/s · ${data.flood.risk}`} />
                )}
                {data.air && <Info k="AQI" v={`${data.air.aqi} · ${data.air.category}`} />}
              </div>
            ) : (
              <Spinner />
            )}
          </TiltCard>

          <TiltCard className="p-4">
            <SectionTitle right={<span className="text-[11px] text-white/40">NASA EONET</span>}>
              Natural hazard events (W. India)
            </SectionTitle>
            <div className="space-y-2">
              {data?.nasaEvents.length ? (
                data.nasaEvents.map((e) => (
                  <a
                    key={e.id}
                    href={e.link}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 transition hover:border-[#38bdf8]/40"
                  >
                    <div className="text-sm font-medium text-white">{e.title}</div>
                    <div className="mt-0.5 text-[11px] text-white/50">
                      {e.category} · {e.distanceKm} km from Pune · {new Date(e.date).toLocaleDateString("en-IN")}
                    </div>
                  </a>
                ))
              ) : (
                <div className="text-sm text-white/55">
                  {data ? "No open EONET events within the western India bounding box right now." : "Loading…"}
                </div>
              )}
            </div>
          </TiltCard>

          <TiltCard className="p-4">
            <SectionTitle right={<span className="text-[11px] text-white/40">Satellite</span>}>
              Satellite view of a station
            </SectionTitle>
            <select
              className="input mb-3"
              value={satStation}
              onChange={(e) => {
                setSatStation(e.target.value);
                setSatFailed(false);
                setSatKey((k) => k + 1);
              }}
            >
              {Array.from(new Map(ALL_STATIONS.map((s) => [s.id, s])).values()).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <div className="relative aspect-square overflow-hidden rounded-xl border border-white/[0.08] bg-black/40">
              {!satFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={satKey}
                  src={`/api/nasa?type=imagery&lat=${station.lat}&lon=${station.lng}&dim=0.08`}
                  alt={`Satellite view near ${station.name}`}
                  className="h-full w-full object-cover"
                  onError={() => setSatFailed(true)}
                />
              ) : (
                <div className="flex h-full items-center justify-center p-4 text-center text-xs text-white/50">
                  Satellite imagery is temporarily unavailable for this station.
                </div>
              )}
              <div className="absolute left-2.5 top-2.5 rounded-md border border-white/15 bg-black/70 px-2 py-0.5 font-mono text-[10px] text-white/85 backdrop-blur">
                {station.lat.toFixed(4)}, {station.lng.toFixed(4)}
              </div>
            </div>
          </TiltCard>
        </div>
      </div>

      <div className="mt-6">
        <SectionTitle
          right={
            <div className="flex gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5 text-[11px]">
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
          City map · corridors, metro & NASA GIBS overlays
        </SectionTitle>
        <PuneMap
          height={480}
          nasaLayer={nasa}
          showPink
          lines={(data?.traffic.corridors ?? []).map((c) => ({
            coords: [c.from, c.to] as [number, number][],
            color: levelColor(c.level),
            weight: 5,
          }))}
          markers={(data?.nasaEvents ?? [])
            .filter((e) => e.distanceKm < 250)
            .map((e) => ({
              lat: e.lat,
              lng: e.lng,
              color: "#ff5a5a",
              size: 16,
              popup: `<b>${e.title}</b><br/>${e.category}`,
            }))}
        />
        <SourceNote>
          NASA GIBS overlays: MODIS Terra true colour, VIIRS NOAA-20 day/night radiance, VIIRS city lights. Basemaps ©
          Esri / OpenStreetMap contributors. Last refresh {data ? timeAgo(data.updatedAt) : "—"} · {hour}:00 IST.
        </SourceNote>
      </div>
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5">
      <div className="text-[10px] font-medium uppercase tracking-wider text-white/45">{k}</div>
      <div className="mt-0.5 text-sm font-semibold text-white">{v}</div>
    </div>
  );
}
