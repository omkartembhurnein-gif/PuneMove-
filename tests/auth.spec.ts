import { test, expect, type Page, type FrameLocator } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inArray } from "drizzle-orm";
import { db, pool } from "../src/db";
import { users } from "../src/db/schema";

const createdUsers: string[] = [];
const password = "Regression!Pune2026";
let appOrigin = "";
let parentOrigin = "";
let tlsServer: Server | undefined;
let tlsDir = "";

type Ui = Page | FrameLocator;

function account() {
  const username = `authfix_${randomBytes(7).toString("hex")}`;
  createdUsers.push(username);
  return username;
}

async function signUp(ui: Ui, username: string) {
  await ui.getByRole("button", { name: "Create account", exact: true }).first().click();
  await ui.getByLabel("Full name", { exact: true }).fill("Login Regression Test");
  await ui.getByLabel("Username", { exact: true }).fill(username);
  await ui.getByLabel("Password", { exact: true }).fill(password);
  await ui.getByRole("button", { name: "Create account", exact: true }).nth(1).click();
}

async function openDashboard(ui: Ui) {
  await ui.getByRole("link", { name: /Continue to City Dashboard/ }).first().click();
  await expect(ui.getByRole("heading", { name: "What is happening in Pune right now?", exact: true })).toBeVisible();
}

/**
 * Use actual TLS rather than route.fulfill/APIRequestContext: intercepted
 * responses can lose partition metadata and APIRequestContext has its own jar,
 * neither of which exercises the browser's actual CHIPS cookie policy.
 * localhost (parent) and 127.0.0.1 (app) are distinct, cross-site HTTPS origins.
 * Certificates are generated for this test run only and removed afterwards.
 */
test.beforeAll(async () => {
  tlsDir = mkdtempSync(join(tmpdir(), "punemove-auth-tls-"));
  const keyPath = join(tlsDir, "key.pem");
  const certPath = join(tlsDir, "cert.pem");
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", keyPath, "-out", certPath, "-subj", "/CN=localhost", "-days", "1"], { stdio: "ignore" });
  const backend = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
  tlsServer = createServer({ key: readFileSync(keyPath), cert: readFileSync(certPath) }, async (incoming, outgoing) => {
    try {
      if (incoming.url === "/__auth_preview") {
        outgoing.writeHead(200, { "Content-Type": "text/html" });
        outgoing.end(`<!doctype html><iframe title="PuneMove preview" style="width:1280px;height:1100px;border:0" src="${appOrigin}/login"></iframe>`);
        return;
      }
      const headers = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (value) headers.set(name, Array.isArray(value) ? value.join(",") : value);
      }
      headers.set("x-forwarded-host", incoming.headers.host!);
      headers.set("x-forwarded-proto", "https");
      headers.delete("content-length");
      const chunks: Buffer[] = [];
      for await (const chunk of incoming) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const response = await fetch(`${backend}${incoming.url}`, {
        method: incoming.method,
        headers,
        body: ["GET", "HEAD"].includes(incoming.method!) ? undefined : Buffer.concat(chunks).toString("utf8"),
        redirect: "manual",
        signal: AbortSignal.timeout(20_000),
      });
      for (const [name, value] of response.headers) {
        if (!["content-encoding", "content-length", "transfer-encoding", "set-cookie", "connection"].includes(name)) outgoing.setHeader(name, value);
      }
      const cookieHeaders = response.headers.getSetCookie();
      if (cookieHeaders.length) outgoing.setHeader("Set-Cookie", cookieHeaders);
      outgoing.statusCode = response.status;
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      if (!outgoing.headersSent) outgoing.writeHead(502);
      outgoing.end("Authentication test proxy could not reach the app.");
    }
  });
  await new Promise<void>((resolve) => tlsServer!.listen(0, "0.0.0.0", resolve));
  const port = (tlsServer.address() as AddressInfo).port;
  appOrigin = `https://127.0.0.1:${port}`;
  parentOrigin = `https://localhost:${port}`;
});

test.afterAll(async () => {
  try {
    if (createdUsers.length) await db.delete(users).where(inArray(users.username, createdUsers));
  } finally {
    if (tlsServer) {
      tlsServer.closeAllConnections();
      await new Promise<void>((resolve) => tlsServer!.close(() => resolve()));
    }
    if (tlsDir) rmSync(tlsDir, { recursive: true, force: true });
    await pool.end();
  }
});

test("HTTP local signup → welcome → dashboard, refresh, logout and password login", async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const username = account();
  await context.addCookies([{ name: "pm_session", value: "a".repeat(64), url: baseURL!, httpOnly: true, sameSite: "Lax" }]);
  await page.goto("/login");
  await signUp(page, username);
  await expect(page).toHaveURL(/\/welcome$/);
  const cookie = (await context.cookies()).find((c) => c.name === "pm_session_v2");
  expect(cookie).toMatchObject({ httpOnly: true, secure: false, sameSite: "Lax" });
  expect((await context.cookies()).some((c) => c.name === "pm_session")).toBe(false);
  await openDashboard(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "What is happening in Pune right now?" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await context.cookies()).some((c) => c.name === "pm_session_v2")).toBe(false);

  // A pre-login server redirect must not be reused after signing in.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Username", { exact: true }).fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole("heading", { name: "Everything you need to move through Pune" })).toBeVisible();
  await openDashboard(page);
  expect(errors).toEqual([]);
});

test("HTTPS session survives an embedded preview with third-party-cookie restrictions", async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCookieControls", { enableThirdPartyCookieRestriction: true });
  await page.goto(`${parentOrigin}/__auth_preview`);
  const ui = page.frameLocator('iframe[title="PuneMove preview"]');
  const username = account();
  await signUp(ui, username);
  await expect(ui.getByRole("link", { name: /Continue to City Dashboard/ }).first()).toBeVisible();
  const cookie = (await context.cookies()).find((c) => c.name === "pm_session_v2");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "None", partitionKey: "https://localhost" });
  await openDashboard(ui);
  // Reload the embedded app, not the outer fixture whose src is always /login.
  const embeddedFrame = page.frames().find((frame) => frame.url().startsWith(appOrigin));
  expect(embeddedFrame).toBeTruthy();
  await embeddedFrame!.goto(embeddedFrame!.url());
  await expect(ui.getByRole("heading", { name: "What is happening in Pune right now?" })).toBeVisible();
  await ui.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(ui.getByRole("heading", { name: "Sign in to your city", exact: true })).toBeVisible();
  expect((await context.cookies()).some((c) => c.name === "pm_session_v2")).toBe(false);
  await ui.getByLabel("Username", { exact: true }).fill(username);
  await ui.getByLabel("Password", { exact: true }).fill(password);
  await ui.locator('button[type="submit"]').click();
  await expect(ui.getByRole("link", { name: /Continue to City Dashboard/ }).first()).toBeVisible();
  await openDashboard(ui);
});

test("HTTPS login also works as a standalone document", async ({ page, context }) => {
  await page.goto(`${appOrigin}/login`);
  await signUp(page, account());
  await expect(page).toHaveURL(`${appOrigin}/welcome`);
  const cookie = (await context.cookies()).find((c) => c.name === "pm_session_v2");
  expect(cookie).toMatchObject({ secure: true, httpOnly: true, sameSite: "None" });
  await openDashboard(page);
});

test("invalid credentials and duplicate usernames show recoverable errors", async ({ page, request }) => {
  const username = account();
  const registration = await request.post("/api/auth/signup", { data: { username, password } });
  expect(registration.status()).toBe(201);
  await page.goto("/login");
  await page.getByLabel("Username", { exact: true }).fill(username);
  await page.getByLabel("Password", { exact: true }).fill("IncorrectPassword");
  await page.locator('button[type="submit"]').click();
  await expect(page.locator("#auth-error")).toContainText("Invalid username or password");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('button[type="submit"]')).toBeEnabled();
  await signUp(page, username);
  await expect(page.locator("#auth-error")).toContainText("already taken");
  await expect(page.locator('button[type="submit"]')).toBeEnabled();
});

test("blocked session storage explains recovery instead of redirecting in a loop", async ({ page }) => {
  await page.route("**/api/auth/me", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ user: null }) }));
  await page.goto("/login");
  await signUp(page, account());
  await expect(page.locator("#auth-error")).toContainText("blocked the sign-in cookie");
  await expect(page.getByRole("link", { name: "Open sign-in in a new tab ↗" })).toHaveAttribute("target", "_blank");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('button[type="submit"]')).toBeEnabled();
});

test("denied localStorage does not break hydration, language selection or sign-in", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Storage denied", "SecurityError"); } });
  });
  await page.goto("/login");
  await page.getByRole("button", { name: "हिन्दी", exact: true }).click();
  await page.getByRole("button", { name: "English", exact: true }).click();
  await signUp(page, account());
  await expect(page).toHaveURL(/\/welcome$/);
  await openDashboard(page);
  expect(errors).toEqual([]);
});

test("cross-origin auth writes are rejected and session responses cannot be cached", async ({ request }) => {
  const blocked = await request.post("/api/auth/login", { headers: { Origin: "https://untrusted.example" }, data: { username: "someone", password } });
  expect(blocked.status()).toBe(403);
  const me = await request.get("/api/auth/me");
  expect(me.headers()["cache-control"]).toContain("no-store");
  const malformed = await request.post("/api/auth/login", { data: null, headers: { "Content-Type": "application/json" } });
  expect(malformed.status()).toBe(400);
});
