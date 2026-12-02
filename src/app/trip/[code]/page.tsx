"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import PuneMap from "@/components/PuneMap";
import { MetroLogo } from "@/components/Logos";
import type { Trip } from "@/db/schema";
import { MODE_LABEL, type Mode } from "@/lib/routing";
import { timeAgo } from "@/lib/useLive";
import { EMERGENCY_NUMBERS } from "@/lib/metro-data";

export default function SharedTripPage() {
  const { code } = useParams<{ code: string }>();
  const [trip, setTrip] = useState<Omit<Trip, "userId"> | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const r = await fetch(`/api/trips?code=${encodeURIComponent(code)}`, { cache: "no-store" });
        const j = await r.json().catch(() => ({}));
        if (cancelled) return;
        if (!r.ok) {
          setErr(j.error ?? "Trip not found");
          if (r.status === 404) setTrip(null);
        } else {
          setErr("");
          setTrip(j.trip);
        }
      } catch {
        if (!cancelled) setErr((e) => e || "Connection lost — retrying…");
      }
    };
    void load();
    const id = setInterval(() => void load(), 10000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [code]);

  const sos = trip?.status === "sos";
  return (
    <div className="relative min-h-screen px-4 py-10">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative mx-auto max-w-3xl">
        <div className="mb-6 flex items-center gap-3">
          <MetroLogo size={40} showText={false} />
          <div>
            <div className="font-display text-lg font-bold text-white">PuneMove · Live trip</div>
            <div className="text-xs text-white/50">Shared tracking link · refreshes every 10 s</div>
          </div>
        </div>
        {err && <div className="glass rounded-2xl p-6 text-sm text-white/75">{err}</div>}
        {trip && (
          <div className={`glass-strong rounded-2xl p-6 ${sos ? "border-red-500/60" : ""}`}>
            {sos && (
              <div className="mb-4 rounded-xl border border-red-400/50 bg-red-500/20 p-3 text-center font-display text-sm font-bold text-red-100">
                SOS ALERT: {trip.travelerName} triggered SOS {trip.sosAt ? timeAgo(trip.sosAt) : ""} — call them now or
                dial 112 if unreachable.
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-white/45">Traveller</div>
                <div className="font-display text-2xl font-bold text-white">{trip.travelerName}</div>
              </div>
              <span className={`chip ${sos ? "level-High" : trip.status === "active" ? "level-Low" : ""}`}>
                {trip.status.toUpperCase()}
              </span>
            </div>
            <div className="mt-4 text-base font-medium text-white">
              {MODE_LABEL[trip.mode as Mode] ?? trip.mode}: {trip.origin} → {trip.destination}
            </div>
            <div className="mt-1 text-xs text-white/55">
              Started {timeAgo(trip.startedAt)} · ETA {trip.etaMinutes} min · last update {timeAgo(trip.updatedAt)}
            </div>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#8e2c8c] via-[#1ba3c6] to-[#2e9e44]"
                animate={{ width: `${trip.progress}%` }}
              />
            </div>
            <div className="mt-1 text-right text-xs tabular-nums text-white/60">
              {trip.progress}% of expected journey time
            </div>
            <div className="mt-5">
              <PuneMap
                height={320}
                center={trip.lastLat && trip.lastLng ? [trip.lastLat, trip.lastLng] : undefined}
                zoom={trip.lastLat ? 14 : 12}
                markers={
                  trip.lastLat && trip.lastLng
                    ? [
                        {
                          lat: trip.lastLat,
                          lng: trip.lastLng,
                          color: sos ? "#ff5a5a" : "#38bdf8",
                          label: trip.travelerName,
                          pulse: true,
                          size: 17,
                        },
                      ]
                    : []
                }
              />
              {!trip.lastLat && (
                <div className="mt-2 text-xs text-white/45">
                  No GPS fix shared yet. Progress shown is time-based.
                </div>
              )}
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-3">
              {EMERGENCY_NUMBERS.slice(0, 3).map((n) => (
                <a key={n.number} href={`tel:${n.number}`} className="btn-ghost text-xs">
                  {n.label} · {n.number}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
