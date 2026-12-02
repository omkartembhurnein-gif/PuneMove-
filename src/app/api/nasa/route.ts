import { NextResponse } from "next/server";
import { fetchWithTimeout } from "@/lib/geo";
import { jsonError, requireUser, validLat, validLng } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Satellite & NASA Open API proxy (keeps NASA_API_KEY server-side).
 *  GET /api/nasa?type=imagery&lat=..&lon=..   → Satellite scene (JPEG/PNG) around a point
 *  GET /api/nasa?type=assets&lat=..&lon=..    → scene metadata (date, id)
 *  GET /api/nasa?type=apod                    → Astronomy picture of the day
 */
export async function GET(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const key = process.env.NASA_API_KEY || "DEMO_KEY";
  const u = new URL(req.url);
  const type = u.searchParams.get("type") ?? "assets";
  const lat = Number(u.searchParams.get("lat") ?? "18.5204");
  const lon = Number(u.searchParams.get("lon") ?? "73.8567");
  const dim = Number(u.searchParams.get("dim") ?? "0.12");
  if (!validLat(lat) || !validLng(lon) || !Number.isFinite(dim) || dim <= 0 || dim > 1) {
    return jsonError("Invalid coordinates.", 400);
  }
  const k = encodeURIComponent(key);
  try {
    if (type === "imagery") {
      try {
        const res = await fetchWithTimeout(
          `https://api.nasa.gov/planetary/earth/imagery?lon=${lon}&lat=${lat}&dim=${dim}&api_key=${k}`,
          8000,
        );
        const contentType = res.headers.get("content-type") ?? "";
        if (res.ok && contentType.startsWith("image/")) {
          const buf = await res.arrayBuffer();
          return new NextResponse(buf, {
            headers: {
              "Content-Type": contentType,
              "Cache-Control": "private, max-age=86400",
              "X-Imagery-Source": "nasa-earth",
            },
          });
        }
      } catch {
        // NASA Earth API frequently times out or returns 500/502; fall back to high-res Esri World Imagery.
      }
      const span = Math.min(0.04, Math.max(0.006, dim * 0.08));
      const fallbackUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=${lon - span},${lat - span},${lon + span},${lat + span}&bboxSR=4326&imageSR=3857&size=512,512&format=jpg&f=image`;
      const esriRes = await fetchWithTimeout(fallbackUrl, 12000);
      if (!esriRes.ok) return jsonError(`Satellite imagery unavailable (${esriRes.status})`, 502);
      const contentType = esriRes.headers.get("content-type") ?? "image/jpeg";
      if (!contentType.startsWith("image/")) return jsonError("Satellite service returned an unexpected response.", 502);
      const buf = await esriRes.arrayBuffer();
      return new NextResponse(buf, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "private, max-age=86400",
          "X-Imagery-Source": "esri-world-imagery",
        },
      });
    }
    if (type === "apod") {
      const res = await fetchWithTimeout(`https://api.nasa.gov/planetary/apod?api_key=${k}&thumbs=true`, 8000);
      const j = await res.json();
      return NextResponse.json(j, { status: res.ok ? 200 : 502 });
    }
    const res = await fetchWithTimeout(`https://api.nasa.gov/planetary/earth/assets?lon=${lon}&lat=${lat}&dim=${dim}&api_key=${k}`, 15000);
    const j = await res.json();
    return NextResponse.json({ ...j, keyConfigured: key !== "DEMO_KEY" }, { status: res.ok ? 200 : 502 });
  } catch {
    return jsonError("Satellite imagery service is unreachable right now.", 502);
  }
}
