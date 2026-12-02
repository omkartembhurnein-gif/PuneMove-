"use client";

import { useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MetroBadge } from "@/components/Logos";
import { useI18n, LANGS } from "@/lib/i18n";

type AuthStatus = "idle" | "authenticating" | "verifying" | "redirecting";

const copy = {
  en: {
    signingIn: "Signing in…", creating: "Creating account…", verifying: "Securing your session…", redirecting: "Signed in! Opening PuneMove…",
    blocked: "Your account is ready, but this browser blocked the sign-in cookie in the preview. Open sign-in in a new tab, then sign in with the same username and password.",
    openTab: "Open sign-in in a new tab ↗", timeout: "Sign-in took too long. Please check your connection and try again.",
    network: "Could not reach the sign-in service. Please try again.", newHere: "First visit? Create an account before signing in.",
  },
  hi: {
    signingIn: "साइन इन हो रहा है…", creating: "खाता बन रहा है…", verifying: "सत्र सुरक्षित किया जा रहा है…", redirecting: "साइन इन सफल! PuneMove खुल रहा है…",
    blocked: "आपका खाता तैयार है, लेकिन ब्राउज़र ने प्रीव्यू में साइन-इन कुकी रोक दी। नया टैब खोलकर उसी उपयोगकर्ता नाम और पासवर्ड से साइन इन करें।",
    openTab: "नए टैब में साइन इन खोलें ↗", timeout: "साइन इन में अधिक समय लगा। कनेक्शन जाँचकर फिर प्रयास करें।",
    network: "साइन-इन सेवा से संपर्क नहीं हो सका। फिर प्रयास करें।", newHere: "पहली बार? साइन इन से पहले खाता बनाएँ।",
  },
  mr: {
    signingIn: "साइन इन होत आहे…", creating: "खाते तयार होत आहे…", verifying: "सत्र सुरक्षित केले जात आहे…", redirecting: "साइन इन यशस्वी! PuneMove उघडत आहे…",
    blocked: "तुमचे खाते तयार आहे, पण ब्राउझरने प्रीव्यूमधील साइन-इन कुकी रोखली. नवीन टॅबमध्ये त्याच वापरकर्तानाव आणि पासवर्डने साइन इन करा.",
    openTab: "नवीन टॅबमध्ये साइन इन उघडा ↗", timeout: "साइन इनला जास्त वेळ लागला. कनेक्शन तपासून पुन्हा प्रयत्न करा.",
    network: "साइन-इन सेवेशी संपर्क झाला नाही. पुन्हा प्रयत्न करा.", newHere: "पहिली भेट? साइन इन करण्यापूर्वी खाते तयार करा.",
  },
};

export default function LoginPage() {
  const { t, lang, setLang } = useI18n();
  const text = copy[lang];
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [cookieBlocked, setCookieBlocked] = useState(false);
  const [status, setStatus] = useState<AuthStatus>("idle");
  const busy = status !== "idle";

  const changeMode = (next: "login" | "signup") => {
    if (busy) return;
    setMode(next);
    setErr("");
    setCookieBlocked(false);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setErr("");
    setCookieBlocked(false);
    setStatus("authenticating");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, displayName, language: lang }),
        signal: controller.signal,
      });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.user) throw new Error(j?.error ?? text.network);

      // A successful password check does not guarantee that an embedded browser
      // accepted Set-Cookie. Verify with a separate, uncached authenticated GET.
      setStatus("verifying");
      const check = await fetch("/api/auth/me", { credentials: "include", cache: "no-store", signal: controller.signal });
      const session = await check.json().catch(() => null);
      if (!check.ok) throw new Error(session?.error ?? text.network);
      if (!session?.user || session.user.id !== j.user.id) {
        setCookieBlocked(true);
        if (mode === "signup") setMode("login");
        throw new Error(text.blocked);
      }

      setStatus("redirecting");
      // A fresh document load avoids reusing pre-login App Router redirects.
      // The token stays in an httpOnly cookie: never in URLs or localStorage.
      window.location.replace("/welcome");
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "AbortError";
      setErr(timedOut ? text.timeout : error instanceof Error ? error.message : text.network);
      setStatus("idle");
    } finally {
      clearTimeout(timeout);
    }
  };

  const buttonText = status === "redirecting" ? text.redirecting : status === "verifying" ? text.verifying : status === "authenticating" ? mode === "login" ? text.signingIn : text.creating : mode === "login" ? t("login") : t("signup");

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
      <div className="beam" />
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-40" preserveAspectRatio="none" viewBox="0 0 1000 600">
        <motion.path d="M-50 420 C 200 380, 350 520, 600 430 S 900 300, 1100 380" fill="none" stroke="#8e2c8c" strokeWidth="3" strokeDasharray="12 18" animate={{ strokeDashoffset: [0, -300] }} transition={{ duration: 8, repeat: Infinity, ease: "linear" }} />
        <motion.path d="M-50 180 C 250 260, 400 90, 650 170 S 900 260, 1100 150" fill="none" stroke="#1ba3c6" strokeWidth="3" strokeDasharray="12 18" animate={{ strokeDashoffset: [0, -300] }} transition={{ duration: 10, repeat: Infinity, ease: "linear" }} />
        {[120, 300, 480, 660, 840].map((x, i) => (
          <motion.circle key={i} cx={x} cy={i % 2 ? 190 : 430} r="5" fill="#fff" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 2, repeat: Infinity, delay: i * 0.3 }} />
        ))}
      </svg>

      <div className="relative z-10 grid w-full max-w-5xl gap-8 lg:grid-cols-2">
        <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7 }} className="hidden flex-col justify-center lg:flex">
          <div className="flex items-center gap-4">
            <div className="animate-float rounded-[28px] bg-white p-2 shadow-[0_20px_60px_rgba(27,163,198,0.35)]"><MetroBadge size={110} /></div>
            <div><div className="font-tech text-xs uppercase tracking-[0.4em] text-[#38f2ff]">Urban Mobility</div><h1 className="gradient-text font-display text-5xl font-bold">PuneMove</h1></div>
          </div>
          <p className="mt-6 max-w-md text-lg text-white/70">{t("tagline")}</p>
          <ul className="mt-8 space-y-3 text-sm text-white/70">
            {["Real-time multi-modal route comparison (metro · bus · auto · cab · bike · walk)", "Live weather, flood & disruption intelligence with NASA + Open-Meteo data", "Crowd levels, last-mile, safety & accessibility built in", "AI Copilot with web-grounded answers, spoken aloud in English · हिन्दी · मराठी"].map((f, i) => (
              <motion.li key={f} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.15 }} className="flex items-start gap-3"><span className="mt-1 h-2 w-2 flex-none rounded-full bg-gradient-to-r from-[#f26522] to-[#1ba3c6]" />{f}</motion.li>
            ))}
          </ul>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15 }} className="glass-strong neon-border relative rounded-3xl p-7 md:p-9">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3 lg:hidden"><MetroBadge size={44} /><span className="font-display text-xl font-bold">PuneMove</span></div>
            <div className="ml-auto flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1">
              {LANGS.map((l) => (
                <button key={l.code} type="button" onClick={() => setLang(l.code)} disabled={busy} className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${lang === l.code ? "bg-gradient-to-r from-[#8e2c8c] to-[#1ba3c6] text-white" : "text-white/60 hover:text-white"}`}>{l.native}</button>
              ))}
            </div>
          </div>

          <div className="mb-6 grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.04] p-1">
            {(["login", "signup"] as const).map((m) => (
              <button key={m} type="button" onClick={() => changeMode(m)} disabled={busy} aria-pressed={mode === m} className="relative rounded-lg py-2 text-sm font-semibold text-white/70">
                {mode === m && <motion.span layoutId="auth-tab" className="pointer-events-none absolute inset-0 rounded-lg bg-white/10" transition={{ type: "spring", stiffness: 400, damping: 30 }} />}
                <span className={`relative ${mode === m ? "text-white" : ""}`}>{m === "login" ? t("login") : t("signup")}</span>
              </button>
            ))}
          </div>

          <h2 className="font-display text-2xl font-bold text-white">{mode === "login" ? t("loginCta") : t("signupCta")}</h2>
          <p className="mt-1 text-sm text-white/50">{mode === "login" ? text.newHere : "Takes 10 seconds. No email needed."}</p>

          <form onSubmit={submit} className="mt-6 space-y-4" aria-busy={busy}>
            <AnimatePresence initial={false}>
              {mode === "signup" && (
                <motion.div key="dn" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                  <label htmlFor="display-name" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/50">{t("displayName")}</label>
                  <input id="display-name" name="displayName" className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Aarav Kulkarni" autoComplete="name" maxLength={80} disabled={busy} />
                </motion.div>
              )}
            </AnimatePresence>
            <div>
              <label htmlFor="username" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/50">{t("username")}</label>
              <input id="username" name="username" className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="aarav_k" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={3} maxLength={40} disabled={busy} aria-describedby={err ? "auth-error" : undefined} />
            </div>
            <div>
              <label htmlFor="password" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/50">{t("password")}</label>
              <input id="password" name="password" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={6} maxLength={128} disabled={busy} aria-describedby={err ? "auth-error" : undefined} />
            </div>
            {err && (
              <motion.div id="auth-error" role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {err}
                {cookieBlocked && <a href="/login" target="_blank" rel="noopener noreferrer" className="mt-3 block font-semibold text-[#38f2ff] underline underline-offset-4">{text.openTab}</a>}
              </motion.div>
            )}
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />}{buttonText}</button>
            <div role="status" className="sr-only" aria-live="polite">{busy ? buttonText : ""}</div>
          </form>
          <p className="mt-5 text-center text-xs text-white/50">
            {mode === "login" ? t("noAccount") : t("haveAccount")}{" "}
            <button type="button" className="font-semibold text-[#38f2ff]" disabled={busy} onClick={() => changeMode(mode === "login" ? "signup" : "login")}>{mode === "login" ? t("signup") : t("login")}</button>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
