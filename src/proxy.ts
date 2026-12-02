import { NextResponse, type NextRequest } from "next/server";

/**
 * HTTPS iframe sessions use SameSite=None. Protect cookie-authenticated writes
 * against CSRF by requiring browser Origin to match this application's host.
 * This also covers trips/reports/contacts, not just login/logout.
 */
export function proxy(request: NextRequest) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) return NextResponse.next();

  const origin = request.headers.get("origin");
  if (!origin) {
    // Allow same-origin clients and non-browser API clients; reject cross-site
    // browser writes even when an Origin header was omitted.
    if (request.headers.get("sec-fetch-site") !== "cross-site") return NextResponse.next();
  } else {
    const hosts = new Set([
      request.nextUrl.host.toLowerCase(),
      request.headers.get("host")?.toLowerCase(),
      request.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase(),
    ].filter(Boolean));
    try {
      const url = new URL(origin);
      if (["http:", "https:"].includes(url.protocol) && hosts.has(url.host.toLowerCase())) return NextResponse.next();
    } catch {
      // Malformed and opaque origins are not trusted.
    }
  }

  return NextResponse.json(
    { error: "This request came from a different website. Open PuneMove in its own tab and try again." },
    { status: 403, headers: { "Cache-Control": "no-store" } },
  );
}

export const config = { matcher: "/api/:path*" };
