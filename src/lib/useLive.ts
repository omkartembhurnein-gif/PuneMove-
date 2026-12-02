"use client";

import { useCallback, useEffect, useState } from "react";
import type { LiveSnapshot } from "./live";

export function useLive(pollMs = 60_000) {
  const [data, setData] = useState<LiveSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSnapshot = useCallback(async (force = false) => {
    try {
      const res = await fetch(`/api/live${force ? "?force=1" : ""}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Live feed error ${res.status}`);
      setData(await res.json());
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch("/api/live", { cache: "no-store" });
        if (!res.ok) throw new Error(`Live feed error ${res.status}`);
        const json = await res.json();
        if (!cancelled) {
          setData(json);
          setError("");
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    const id = setInterval(() => void run(), pollMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [pollMs]);

  const reload = useCallback(() => {
    setLoading(true);
    void fetchSnapshot(true);
  }, [fetchSnapshot]);

  return { data, loading, error, reload };
}

export function levelColor(level: string) {
  return level === "High" ? "#ff5a5a" : level === "Medium" ? "#ffd166" : "#6ee7a8";
}

export function timeAgo(iso: string | Date) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}
