import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { randomBytes } from "crypto";
import { db } from "@/db";
import { trips, emergencyContacts } from "@/db/schema";
import { jsonError, rateLimit, readJson, requireUser, str, validLat, validLng, clientIp } from "@/lib/http";

export const dynamic = "force-dynamic";

const MODES = ["metro", "bus", "auto", "taxi", "bike", "walk", "cycle", "train", "erickshaw"];
const CODE_RE = /^[A-F0-9]{8,16}$/;

/** GET /api/trips            → my trips + contacts (auth)
 *  GET /api/trips?code=XYZ   → public shared trip view (no account needed) */
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (code) {
    if (!rateLimit(`trip-view:${clientIp(req)}`, 120, 60_000)) return jsonError("Too many requests. Please slow down.", 429);
    const normalized = code.trim().toUpperCase();
    if (!CODE_RE.test(normalized)) return jsonError("Trip not found", 404);
    const [trip] = await db.select().from(trips).where(eq(trips.shareCode, normalized)).limit(1);
    if (!trip) return jsonError("Trip not found", 404);
    // Public view: never expose the owner's account id, and stop revealing the
    // last known position once the trip has ended.
    const live = trip.status === "active" || trip.status === "sos";
    const { userId: _userId, ...rest } = trip;
    void _userId;
    return NextResponse.json({ trip: { ...rest, lastLat: live ? rest.lastLat : null, lastLng: live ? rest.lastLng : null } }, { headers: { "Cache-Control": "no-store" } });
  }
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { user } = auth;
  const [mine, contacts] = await Promise.all([
    db.select().from(trips).where(eq(trips.userId, user.id)).orderBy(desc(trips.startedAt)).limit(10),
    db.select().from(emergencyContacts).where(eq(emergencyContacts.userId, user.id)).orderBy(desc(emergencyContacts.createdAt)),
  ]);
  return NextResponse.json({ trips: mine, contacts }, { headers: { "Cache-Control": "no-store" } });
}

/** POST /api/trips { origin, destination, mode, etaMinutes } → create shared trip
 *  POST /api/trips { contact: { name, phone, relation } }      → add emergency contact */
export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { user } = auth;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.", 400);

  if (body.contact !== undefined) {
    const c = (body.contact && typeof body.contact === "object" ? body.contact : {}) as Record<string, unknown>;
    const name = str(c.name, 80);
    const phone = str(c.phone, 20);
    if (!name || !phone) return jsonError("Name and phone required", 400);
    if (!/^\+?[0-9][0-9\s-]{5,18}$/.test(phone)) return jsonError("Enter a valid phone number, e.g. +91 98765 43210", 400);
    const existing = await db.select({ id: emergencyContacts.id }).from(emergencyContacts).where(eq(emergencyContacts.userId, user.id));
    if (existing.length >= 20) return jsonError("You can save up to 20 trusted contacts.", 400);
    const [row] = await db.insert(emergencyContacts).values({ userId: user.id, name, phone, relation: str(c.relation, 40) || "Family" }).returning();
    return NextResponse.json({ contact: row });
  }

  const origin = str(body.origin, 140);
  const destination = str(body.destination, 140);
  if (!origin || !destination) return jsonError("Origin and destination required", 400);
  const mode = typeof body.mode === "string" && MODES.includes(body.mode) ? body.mode : "metro";
  const eta = Math.max(1, Math.min(600, Math.round(Number(body.etaMinutes)) || 30));

  // end any previous active trips
  await db.update(trips).set({ status: "completed", updatedAt: new Date() }).where(and(eq(trips.userId, user.id), eq(trips.status, "active")));
  const shareCode = randomBytes(6).toString("hex").toUpperCase(); // 48 bits: infeasible to enumerate
  const [trip] = await db
    .insert(trips)
    .values({ userId: user.id, travelerName: user.displayName, shareCode, origin, destination, mode, etaMinutes: eta })
    .returning();
  return NextResponse.json({ trip });
}

/** PATCH /api/trips { code, progress?, lat?, lng?, status?, sos? } → traveller updates (owner only) */
export async function PATCH(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { user } = auth;
  const body = await readJson(req);
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!body || !CODE_RE.test(code)) return jsonError("Trip not found", 404);
  const [trip] = await db.select().from(trips).where(and(eq(trips.shareCode, code), eq(trips.userId, user.id))).limit(1);
  if (!trip) return jsonError("Trip not found", 404);

  const patch: Partial<typeof trips.$inferInsert> = { updatedAt: new Date() };
  if (typeof body.progress === "number" && Number.isFinite(body.progress)) patch.progress = Math.max(0, Math.min(100, Math.round(body.progress)));
  if (validLat(body.lat) && validLng(body.lng)) {
    patch.lastLat = body.lat;
    patch.lastLng = body.lng;
  }
  if (typeof body.status === "string" && ["active", "completed", "cancelled", "sos"].includes(body.status)) patch.status = body.status;
  if (body.sos === true) {
    patch.status = "sos";
    patch.sosAt = new Date();
  }
  // An ended trip stays ended: late GPS pings must not reopen it or move its position.
  if ((trip.status === "completed" || trip.status === "cancelled") && !patch.status) return NextResponse.json({ trip });
  const [row] = await db.update(trips).set(patch).where(eq(trips.id, trip.id)).returning();
  return NextResponse.json({ trip: row });
}

export async function DELETE(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { user } = auth;
  const id = Number(new URL(req.url).searchParams.get("contact"));
  if (!Number.isInteger(id) || id <= 0) return jsonError("contact id required", 400);
  await db.delete(emergencyContacts).where(and(eq(emergencyContacts.id, id), eq(emergencyContacts.userId, user.id)));
  return NextResponse.json({ ok: true });
}
