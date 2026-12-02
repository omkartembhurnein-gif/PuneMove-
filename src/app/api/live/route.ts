import { NextResponse } from "next/server";
import { getLiveSnapshot } from "@/lib/live";
import { jsonError, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const force = new URL(req.url).searchParams.get("force") === "1";
  try {
    const data = await getLiveSnapshot(force);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Live snapshot failed", e);
    return jsonError("Live city data is temporarily unavailable.", 500);
  }
}
