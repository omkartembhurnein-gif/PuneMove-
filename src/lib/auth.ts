import { cookies, headers } from "next/headers";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, lt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, type User } from "@/db/schema";

export const SESSION_COOKIE = "pm_session_v2";
const LEGACY_SESSION_COOKIE = "pm_session";
const SESSION_DAYS = 7;
const SESSION_SECONDS = SESSION_DAYS * 24 * 60 * 60;

export type PublicUser = Pick<User, "id" | "username" | "displayName" | "language" | "createdAt">;

export function toPublic(u: User): PublicUser {
  return { id: u.id, username: u.username, displayName: u.displayName, language: u.language, createdAt: u.createdAt };
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}

export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

/**
 * The public preview is HTTPS even when the reverse proxy talks HTTP to Next.
 * Lax cookies are not sent inside a cross-site preview iframe. HTTPS sessions
 * therefore use CHIPS (Secure + SameSite=None + Partitioned). Local HTTP keeps
 * a regular Lax cookie so `npm run dev` works without TLS or extra config.
 * Cookie-authenticated API writes are protected by the origin check in proxy.ts.
 */
async function sessionCookieSettings(request?: Request) {
  const incoming = request?.headers ?? await headers();
  const forwardedProto = incoming.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  let https = forwardedProto === "https" || request?.url.startsWith("https://") === true;

  // Some preview proxies omit X-Forwarded-Proto, but browser POSTs still carry
  // the actual HTTPS origin. Origin is validated before auth POSTs reach here.
  if (incoming.get("origin")?.startsWith("https://")) https = true;
  if (process.env.COOKIE_SECURE === "true") https = true;

  return {
    httpOnly: true,
    sameSite: https ? "none" as const : "lax" as const,
    secure: https,
    partitioned: https,
    path: "/",
    priority: "high" as const,
  };
}

export async function createSession(userId: number, request?: Request) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000);
  await db.insert(sessions).values({ userId, token, expiresAt });
  // Housekeeping: drop this user's expired sessions so the table cannot grow without bound.
  await db.delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())));
  const jar = await cookies();
  const settings = await sessionCookieSettings(request);
  const legacy = jar.get(LEGACY_SESSION_COOKIE)?.value;
  if (legacy) await db.delete(sessions).where(eq(sessions.token, legacy));
  // Use a new cookie name so old unpartitioned cookies cannot shadow the new
  // partitioned session when a visitor has already used the previous build.
  jar.set(LEGACY_SESSION_COOKIE, "", { ...settings, partitioned: false, sameSite: "lax", expires: new Date(0), maxAge: 0 });
  jar.set(SESSION_COOKIE, token, {
    ...settings,
    expires: expiresAt,
    maxAge: SESSION_SECONDS,
  });
}

export async function destroySession(request?: Request) {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const legacy = jar.get(LEGACY_SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.token, token));
  if (legacy) await db.delete(sessions).where(eq(sessions.token, legacy));
  const settings = await sessionCookieSettings(request);

  // A partitioned cookie must be cleared with the same partition attributes.
  // Revoking the database session also invalidates any legacy cookie copy.
  jar.set(SESSION_COOKIE, "", {
    ...settings,
    expires: new Date(0),
    maxAge: 0,
  });
  jar.set(LEGACY_SESSION_COOKIE, "", { ...settings, partitioned: false, sameSite: "lax", expires: new Date(0), maxAge: 0 });
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;

  // Let database failures surface as service errors instead of disguising them
  // as "signed out", which used to cause an unexplained redirect loop.
  const rows = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return rows[0] ? toPublic(rows[0].user) : null;
}
