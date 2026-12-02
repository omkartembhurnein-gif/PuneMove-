import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { reports, reportVotes } from "@/db/schema";
import { nearestPlace } from "@/lib/geo";
import { REPORT_TYPES } from "@/lib/metro-data";
import { jsonError, readJson, requireUser, str, validLat, validLng } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const rows = await db.select().from(reports).orderBy(desc(reports.createdAt)).limit(200);
    const byType: Record<string, number> = {};
    const byArea: Record<string, number> = {};
    for (const r of rows) {
      byType[r.type] = (byType[r.type] ?? 0) + 1;
      byArea[r.area] = (byArea[r.area] ?? 0) + 1;
    }
    return NextResponse.json({ reports: rows, byType, byArea });
  } catch {
    return jsonError("Reports are temporarily unavailable.", 503);
  }
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { user } = auth;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.", 400);

  const type = str(body.type, 40);
  const title = str(body.title, 140);
  if (!REPORT_TYPES.some((t) => t.id === type)) return jsonError("Invalid report type", 400);
  if (title.length < 4) return jsonError("Please add a short title", 400);
  if (!validLat(body.lat) || !validLng(body.lng)) return jsonError("Location required — tap the map or use GPS", 400);

  const area = str(body.area, 80) || nearestPlace([body.lat, body.lng])?.area || "Pune";
  const severity = typeof body.severity === "string" && ["low", "medium", "high"].includes(body.severity) ? body.severity : "medium";
  try {
    const [row] = await db
      .insert(reports)
      .values({ userId: user.id, reporter: user.displayName, type, title, description: str(body.description, 2000), lat: body.lat, lng: body.lng, area, severity })
      .returning();
    return NextResponse.json({ report: row });
  } catch {
    return jsonError("Could not save the report. Please try again.", 503);
  }
}

export async function PATCH(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { user } = auth;
  const body = await readJson(req);
  const id = Number(body?.id);
  if (!body || !Number.isInteger(id) || id <= 0) return jsonError("Invalid report id.", 400);

  try {
    if (body.action === "upvote") {
      // One vote per person per report (enforced by a unique index).
      const inserted = await db.insert(reportVotes).values({ reportId: id, userId: user.id }).onConflictDoNothing().returning({ id: reportVotes.id });
      if (!inserted.length) return jsonError("You already upvoted this report.", 409);
      const [row] = await db.update(reports).set({ upvotes: sql`${reports.upvotes} + 1` }).where(eq(reports.id, id)).returning();
      if (!row) return jsonError("Report not found.", 404);
      return NextResponse.json({ report: row });
    }
    if (body.action === "resolve") {
      // Only the person who filed a report may close it.
      const [row] = await db.update(reports).set({ status: "resolved" }).where(and(eq(reports.id, id), eq(reports.userId, user.id))).returning();
      if (!row) return jsonError("Report not found, or it belongs to someone else.", 404);
      return NextResponse.json({ report: row });
    }
    return jsonError("Unknown action", 400);
  } catch (e) {
    // 23503 = foreign key violation (report id does not exist)
    const code = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
    if (code === "23503") return jsonError("Report not found.", 404);
    return jsonError("Could not update the report. Please try again.", 503);
  }
}
