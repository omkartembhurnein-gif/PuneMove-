"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import PuneMap from "@/components/PuneMap";
import { PageHeader, SectionTitle, SourceNote, TiltCard, Reveal } from "@/components/ui";
import { IconCheck, IconCopy, IconTrash } from "@/components/Icons";
import { useI18n } from "@/lib/i18n";
import type { Trip, EmergencyContact } from "@/db/schema";
import { MODE_LABEL, type Mode } from "@/lib/routing";
import { timeAgo } from "@/lib/useLive";

export default function TripPage() {
  const { t } = useI18n();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [mode, setMode] = useState<Mode>("metro");
  const [eta, setEta] = useState(30);
  const [busy, setBusy] = useState(false);
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cRel, setCRel] = useState("Family");
  const [pos, setPos] = useState<[number, number] | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/trips", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Could not load your trips.");
      setTrips(j.trips ?? []);
      setContacts(j.contacts ?? []);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const send = useCallback(async (method: string, body: unknown, url = "/api/trips") => {
    setError("");
    try {
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "Request failed. Please try again.");
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/trips", { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? "Could not load your trips.");
        if (!cancelled) {
          setTrips(j.trips ?? []);
          setContacts(j.contacts ?? []);
        }
      })
      .catch((e) => {
        if (!cancelled) setError((e as Error).message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const active = trips.find((tr) => tr.status === "active" || tr.status === "sos");
  const shareUrl = active && typeof window !== "undefined" ? `${window.location.origin}/trip/${active.shareCode}` : "";

  const activeRef = useRef(active);
  const posRef = useRef(pos);
  useEffect(() => {
    activeRef.current = active;
    posRef.current = pos;
  });
  const activeCode = active?.shareCode;
  useEffect(() => {
    if (!activeCode) return;
    const tick = async () => {
      const trip = activeRef.current;
      if (!trip) return;
      const elapsedMin = (Date.now() - new Date(trip.startedAt).getTime()) / 60000;
      const progress = Math.min(99, Math.round((elapsedMin / trip.etaMinutes) * 100));
      const p = posRef.current;
      await fetch("/api/trips", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trip.shareCode, progress, lat: p?.[0], lng: p?.[1] }),
      }).catch(() => {});
      void load();
    };
    void tick();
    const id = setInterval(() => void tick(), 15000);
    const watchId = navigator.geolocation?.watchPosition(
      (p) => setPos([p.coords.latitude, p.coords.longitude]),
      () => {},
      { enableHighAccuracy: true },
    );
    return () => {
      clearInterval(id);
      if (watchId !== undefined) navigator.geolocation?.clearWatch(watchId);
    };
  }, [activeCode, load]);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await send("POST", { origin, destination, mode, etaMinutes: eta });
    setBusy(false);
    void load();
  };
  const update = async (patch: Record<string, unknown>) => {
    if (!active) return;
    await send("PATCH", { code: active.shareCode, ...patch });
    void load();
  };
  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await send("POST", { contact: { name: cName, phone: cPhone, relation: cRel } })) {
      setCName("");
      setCPhone("");
    }
    void load();
  };
  const removeContact = async (id: number) => {
    await send("DELETE", undefined, `/api/trips?contact=${id}`);
    void load();
  };

  const waText = (sos = false) =>
    encodeURIComponent(
      `${sos ? "SOS! I need help. " : "I'm travelling "}${
        active
          ? `${active.origin} → ${active.destination} by ${MODE_LABEL[active.mode as Mode] ?? active.mode}. Track me live: ${shareUrl}`
          : ""
      }${pos ? ` Current location: https://maps.google.com/?q=${pos[0]},${pos[1]}` : ""}`,
    );

  return (
    <div>
      <PageHeader
        eyebrow={t("nav_trip")}
        title="Trip sharing & emergency support"
        subtitle="Share a live tracking link with trusted contacts — they can follow your route, progress and last known GPS position without an account."
      />
      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-2">
          {!active ? (
            <TiltCard className="p-5">
              <SectionTitle>{t("startTrip")}</SectionTitle>
              <form onSubmit={start} className="space-y-3">
                <input
                  className="input"
                  placeholder={t("from")}
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  required
                />
                <input
                  className="input"
                  placeholder={t("to")}
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <select className="input" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                    {(["metro", "bus", "auto", "taxi", "bike", "walk", "cycle", "train"] as Mode[]).map((m) => (
                      <option key={m} value={m}>
                        {MODE_LABEL[m]}
                      </option>
                    ))}
                  </select>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    max={600}
                    value={eta}
                    onChange={(e) => setEta(Number(e.target.value))}
                    placeholder="ETA (min)"
                  />
                </div>
                <button className="btn-primary w-full" disabled={busy}>
                  {busy ? "Starting…" : `${t("startTrip")} →`}
                </button>
              </form>
            </TiltCard>
          ) : (
            <TiltCard className={`p-5 ${active.status === "sos" ? "border-red-500/50" : ""}`}>
              <div className="flex items-center justify-between">
                <SectionTitle>Live trip · {active.shareCode}</SectionTitle>
                <span className={`chip ${active.status === "sos" ? "level-High" : "level-Low"}`}>
                  {active.status === "sos" ? "SOS ACTIVE" : "Sharing"}
                </span>
              </div>
              <div className="text-sm font-medium text-white">
                {MODE_LABEL[active.mode as Mode] ?? active.mode}: {active.origin} → {active.destination}
              </div>
              <div className="mt-1 text-xs text-white/50">
                Started {timeAgo(active.startedAt)} · ETA {active.etaMinutes} min · updated {timeAgo(active.updatedAt)}
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#8e2c8c] to-[#1ba3c6]"
                  animate={{ width: `${active.progress}%` }}
                />
              </div>
              <div className="mt-1 text-right text-xs tabular-nums text-white/60">{active.progress}%</div>
              <div className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.025] p-2.5 text-xs">
                <div className="truncate font-mono text-white/75">{shareUrl}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    className="btn-ghost !py-1 text-xs"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(shareUrl);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      } catch {
                        setError("Could not copy automatically — select the link above and copy it.");
                      }
                    }}
                  >
                    {copied ? <IconCheck size={13} /> : <IconCopy size={13} />}
                    <span>{copied ? "Copied" : "Copy link"}</span>
                  </button>
                  <a
                    className="btn-ghost !py-1 text-xs"
                    href={`https://wa.me/?text=${waText()}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Share on WhatsApp
                  </a>
                  <a className="btn-ghost !py-1 text-xs" href={`sms:?body=${waText()}`}>
                    SMS
                  </a>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  onClick={() => update({ status: "completed", progress: 100 })}
                  className="btn-ghost text-xs"
                >
                  Mark arrived
                </button>
                <button onClick={() => update({ status: "cancelled" })} className="btn-ghost text-xs">
                  Cancel trip
                </button>
              </div>
              <a
                href={`https://wa.me/?text=${waText(true)}`}
                target="_blank"
                rel="noreferrer"
                onClick={() => update({ sos: true })}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-700 py-2.5 font-display text-sm font-bold text-white shadow-lg"
              >
                {t("sos")} — alert contacts & call 112
              </a>
              <a href="tel:112" className="mt-2 block text-center text-xs text-red-300 underline">
                Call 112 now
              </a>
            </TiltCard>
          )}

          <TiltCard className="p-5">
            <SectionTitle>{t("emergencyContacts")}</SectionTitle>
            <form onSubmit={addContact} className="grid grid-cols-5 gap-2">
              <input
                className="input col-span-2 !py-2 text-sm"
                placeholder="Name"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                required
              />
              <input
                className="input col-span-2 !py-2 text-sm"
                placeholder="+91…"
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
                required
              />
              <select className="input !py-2 text-sm" value={cRel} onChange={(e) => setCRel(e.target.value)}>
                <option>Family</option>
                <option>Friend</option>
                <option>Colleague</option>
              </select>
              <button className="btn-ghost col-span-5 !py-2 text-xs">+ Add trusted contact</button>
            </form>
            <div className="mt-3 space-y-1.5">
              {contacts.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-sm"
                >
                  <div>
                    <div className="font-medium text-white">
                      {c.name} <span className="text-xs font-normal text-white/45">· {c.relation}</span>
                    </div>
                    <div className="font-mono text-xs text-white/50">{c.phone}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <a className="chip hover:border-white/25" href={`tel:${c.phone}`}>
                      Call
                    </a>
                    <a
                      className="chip hover:border-white/25"
                      href={`https://wa.me/${c.phone.replace(/\D/g, "")}?text=${waText(active?.status === "sos")}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp
                    </a>
                    <button
                      className="chip cursor-pointer hover:border-red-400/50 hover:text-red-300"
                      onClick={() => removeContact(c.id)}
                      aria-label={`Remove ${c.name}`}
                    >
                      <IconTrash size={12} />
                    </button>
                  </div>
                </div>
              ))}
              {!contacts.length && (
                <div className="text-xs text-white/45">
                  No contacts yet — add family or friends who should see your trips.
                </div>
              )}
            </div>
          </TiltCard>
        </div>

        <div className="space-y-6 xl:col-span-3">
          <div>
            <SectionTitle
              right={
                <span className="font-mono text-xs text-white/50">
                  {pos ? `GPS ${pos[0].toFixed(4)}, ${pos[1].toFixed(4)}` : "GPS off / permission needed"}
                </span>
              }
            >
              Your live position
            </SectionTitle>
            <PuneMap
              height={380}
              center={pos ?? undefined}
              zoom={pos ? 14 : 12}
              markers={pos ? [{ lat: pos[0], lng: pos[1], color: "#38bdf8", label: "You", pulse: true, size: 17 }] : []}
            />
            <SourceNote>
              Location is sent to the server only while a trip is active (every 15 s) and shown to anyone with your
              share link. End the trip to stop sharing.
            </SourceNote>
          </div>
          <Reveal>
            <SectionTitle>Recent trips</SectionTitle>
            <div className="space-y-1.5">
              {trips.map((tr) => (
                <div key={tr.id} className="glass flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm">
                  <div>
                    <span className="font-medium text-white">
                      {MODE_LABEL[tr.mode as Mode] ?? tr.mode}: {tr.origin} → {tr.destination}
                    </span>
                    <div className="text-[11px] text-white/45">
                      {timeAgo(tr.startedAt)} · code {tr.shareCode}
                    </div>
                  </div>
                  <span
                    className={`chip ${
                      tr.status === "sos" ? "level-High" : tr.status === "active" ? "level-Low" : ""
                    }`}
                  >
                    {tr.status}
                  </span>
                </div>
              ))}
              {!trips.length && <div className="text-xs text-white/45">No trips yet.</div>}
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
