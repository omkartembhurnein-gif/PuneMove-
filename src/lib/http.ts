import { NextResponse } from "next/server";
import { getCurrentUser, type PublicUser } from "@/lib/auth";

export function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Parse a JSON object body; returns null for malformed / non-object payloads instead of throwing a 500. */
export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Resolve the signed-in user or a ready-made 401 response. */
export type AuthResult = { ok: true; user: PublicUser } | { ok: false; response: NextResponse };

export async function requireUser(): Promise<AuthResult> {
  try {
    const user = await getCurrentUser();
    if (!user) return { ok: false, response: jsonError("Please sign in first.", 401) };
    return { ok: true, user };
  } catch {
    return { ok: false, response: jsonError("The account service is temporarily unavailable. Please try again.", 503) };
  }
}

export const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export const validLat = (v: unknown): v is number => finite(v) && v >= -90 && v <= 90;
export const validLng = (v: unknown): v is number => finite(v) && v >= -180 && v <= 180;

/**
 * Tiny in-memory sliding-window limiter (per server instance). Good enough to blunt
 * password guessing and API-key burning; use a shared store (Redis) if you scale out.
 */
const buckets = new Map<string, number[]>();
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (!v.some((t) => now - t < windowMs)) buckets.delete(k);
  }
  return true;
}

/** Read-only check: has this key already used up its allowance? (does not consume any) */
export function isRateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  return (buckets.get(key) ?? []).filter((t) => now - t < windowMs).length >= limit;
}

/** Record one event against a key (e.g. a failed login). */
export function recordHit(key: string) {
  const list = buckets.get(key) ?? [];
  list.push(Date.now());
  buckets.set(key, list);
}

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}
