import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { randomBytes } from "crypto";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, destroySession, getCurrentUser, hashPassword, toPublic, verifyPassword } from "@/lib/auth";
import { clientIp, isRateLimited, recordHit } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// A real bcrypt hash of a random value, built once; used only to equalise timing for unknown usernames.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(16).toString("hex")));
const WINDOW_MS = 10 * 60_000;
const MAX_FAILED_LOGINS = 10;
const MAX_SIGNUPS = 30;

type Ctx = { params: Promise<{ action: string }> };
const noCache = { "Cache-Control": "private, no-store, max-age=0", Pragma: "no-cache" };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: noCache });
}

function serviceError(error: unknown) {
  // Never expose database details, credentials or password hashes to clients.
  const err = error as { code?: string; cause?: { code?: string } };
  if (err?.code === "23505" || err?.cause?.code === "23505") {
    return json({ error: "That username is already taken. Sign in or choose a different username." }, 409);
  }
  console.error("Authentication service unavailable", { code: err?.code ?? err?.cause?.code ?? "unknown" });
  return json({ error: "The account service is temporarily unavailable. Please try again in a moment." }, 503);
}

export async function GET(_req: Request, ctx: Ctx) {
  const { action } = await ctx.params;
  if (action !== "me") return json({ error: "Not found" }, 404);
  try {
    return json({ user: await getCurrentUser() });
  } catch (error) {
    return serviceError(error);
  }
}

export async function POST(req: Request, ctx: Ctx) {
  const { action } = await ctx.params;
  if (!["signup", "login", "logout"].includes(action)) return json({ error: "Not found" }, 404);

  try {
    if (action === "logout") {
      await destroySession(req);
      return json({ ok: true });
    }

    let parsed: unknown;
    try {
      parsed = await req.json();
    } catch {
      return json({ error: "Invalid request. Please try again." }, 400);
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ error: "Invalid request." }, 400);
    const body = parsed as Record<string, unknown>;
    // Throttle credential guessing (failed logins only) and account spam (per IP, per server instance).
    const ip = clientIp(req);
    const failKey = `auth:fail:${ip}`;
    const signupKey = `auth:signup:${ip}`;
    if (action === "login" && isRateLimited(failKey, MAX_FAILED_LOGINS, WINDOW_MS)) {
      return json({ error: "Too many failed attempts. Please wait a few minutes and try again." }, 429);
    }
    if (action === "signup") {
      if (isRateLimited(signupKey, MAX_SIGNUPS, WINDOW_MS)) return json({ error: "Too many sign-ups from this network. Please try again later." }, 429);
      recordHit(signupKey);
    }
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!/^[a-z0-9_.]{3,40}$/.test(username)) {
      return json({ error: "Username must be 3–40 characters: letters, numbers, _ or ." }, 400);
    }
    if (password.length < 6) return json({ error: "Password must be at least 6 characters." }, 400);
    if (password.length > 128) return json({ error: "Password must be 128 characters or fewer." }, 400);

    if (action === "signup") {
      const existing = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
      if (existing.length) return json({ error: "That username is already taken. Sign in or choose a different username." }, 409);

      const displayName = typeof body.displayName === "string" ? body.displayName.replace(/[\u0000-\u001f\u007f<>]/g, "").trim() : "";
      const language = typeof body.language === "string" && ["en", "hi", "mr"].includes(body.language) ? body.language : "en";
      const [user] = await db
        .insert(users)
        .values({ username, displayName: (displayName || username).slice(0, 80), passwordHash: await hashPassword(password), language })
        .returning();
      await createSession(user.id, req);
      return json({ user: toPublic(user), next: "/welcome" }, 201);
    }

    const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
    // Always run one bcrypt comparison so response time does not reveal whether a username exists.
    const passwordOk = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
    if (!user || !passwordOk) {
      recordHit(failKey);
      return json({ error: "Invalid username or password. New here? Choose Create account first." }, 401);
    }
    await createSession(user.id, req);
    return json({ user: toPublic(user), next: "/welcome" });
  } catch (error) {
    return serviceError(error);
  }
}
