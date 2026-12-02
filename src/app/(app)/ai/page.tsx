"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PageHeader, SourceNote, Spinner } from "@/components/ui";
import { MetroLogo } from "@/components/Logos";
import { IconCheck, IconCopy, IconMic, IconRefresh, IconSend, IconVolume } from "@/components/Icons";
import { useI18n } from "@/lib/i18n";

type ProviderChoice = "auto" | "openrouter" | "groq" | "gemini";

interface Msg {
  role: "user" | "assistant";
  content: string;
  sources?: { uri: string; title: string }[];
  queries?: string[];
  model?: string;
  provider?: string;
  error?: boolean;
}

const PROVIDER_LABELS: Record<ProviderChoice, string> = {
  auto: "Auto (Fallback)",
  openrouter: "OpenRouter",
  groq: "Groq",
  gemini: "Gemini",
};

const QUICK: Record<string, string[]> = {
  en: [
    "Fastest way from Hinjawadi to Swargate right now?",
    "Is it raining in Pune — should I take metro or cab?",
    "Cheapest way from Kothrud to Pune Airport at 6 pm",
    "Which metro stations are crowded right now?",
    "Wheelchair-friendly route from Pune Station to Deccan",
    "Auto fare from Ramwadi Metro to Pune Airport",
  ],
  hi: [
    "अभी हिंजवडी से स्वारगेट जाने का सबसे तेज़ तरीका?",
    "कोथरूड से एयरपोर्ट सबसे सस्ता रास्ता?",
    "अभी कौन से मेट्रो स्टेशन पर भीड़ है?",
    "पुणे स्टेशन से डेक्कन व्हीलचेयर-अनुकूल रास्ता?",
  ],
  mr: [
    "आत्ता हिंजवडी ते स्वारगेट सर्वात जलद मार्ग कोणता?",
    "कोथरूड ते विमानतळ सर्वात स्वस्त मार्ग?",
    "आत्ता कोणत्या मेट्रो स्थानकांवर गर्दी आहे?",
    "पुणे स्टेशन ते डेक्कन व्हीलचेअर-सुलभ मार्ग?",
  ],
};

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(u: string) {
  try {
    const url = new URL(u);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function md(s: string) {
  const lines = escapeHtml(s).split("\n");
  let html = "";
  let listTag: "ul" | "ol" | null = null;
  let inTable = false;
  let tableHeaderDone = false;

  const formatInline = (text: string) =>
    text
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*]+?)\*/g, "$1<em>$2</em>")
      .replace(/`(.+?)`/g, "<code>$1</code>")
      .replace(
        /\[(.+?)\]\((https?:\/\/[^)\s"'<>]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
      );

  const closeList = () => {
    if (listTag) {
      html += `</${listTag}>`;
      listTag = null;
    }
  };
  const closeTable = () => {
    if (inTable) {
      html += tableHeaderDone ? "</tbody></table></div>" : "</table></div>";
      inTable = false;
      tableHeaderDone = false;
    }
  };

  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx];
    const trimmed = raw.trim();

    // Markdown pipe table row
    if (/^\|.+\|$/.test(trimmed)) {
      closeList();
      const cells = trimmed
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      const isSeparator = cells.every((c) => /^:?-{2,}:?$/.test(c));
      if (isSeparator) {
        if (inTable && !tableHeaderDone) {
          html += "<tbody>";
          tableHeaderDone = true;
        }
        continue;
      }
      if (!inTable) {
        const nextLine = lines[idx + 1]?.trim() ?? "";
        const hasSep = /^\|[\s:|-]+\|$/.test(nextLine);
        html += '<div class="my-2 overflow-x-auto rounded-xl border border-white/10"><table>';
        inTable = true;
        if (hasSep) {
          html += `<thead><tr>${cells.map((c) => `<th>${formatInline(c)}</th>`).join("")}</tr></thead>`;
          tableHeaderDone = false;
          continue;
        }
        html += "<tbody>";
        tableHeaderDone = true;
      }
      html += `<tr>${cells.map((c) => `<td>${formatInline(c)}</td>`).join("")}</tr>`;
      continue;
    }
    closeTable();

    const line = formatInline(raw);
    const h = line.match(/^(#{1,3})\s+(.*)/);
    const ul = line.match(/^\s*[-*•]\s+(.*)/);
    const ol = line.match(/^\s*\d+\.\s+(.*)/);
    if (ul) {
      if (listTag !== "ul") {
        closeList();
        html += "<ul>";
        listTag = "ul";
      }
      html += `<li>${ul[1]}</li>`;
      continue;
    }
    if (ol) {
      if (listTag !== "ol") {
        closeList();
        html += "<ol>";
        listTag = "ol";
      }
      html += `<li>${ol[1]}</li>`;
      continue;
    }
    closeList();
    if (h) html += `<h3>${h[2]}</h3>`;
    else if (line.trim()) html += `<p>${line}</p>`;
  }
  closeList();
  closeTable();
  return html;
}

function plain(s: string) {
  return s
    .replace(/[*#`_>]/g, "")
    .replace(/\[(.+?)\]\(.+?\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "");
}

export default function AiPage() {
  const { t, lang, speechLang } = useI18n();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [provider, setProvider] = useState<ProviderChoice>("auto");
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () => setVoices(window.speechSynthesis?.getVoices() ?? []);
    load();
    window.speechSynthesis?.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis?.removeEventListener("voiceschanged", load);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy]);

  const speak = useCallback(
    (text: string) => {
      if (!window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(plain(text).slice(0, 1200));
      u.lang = speechLang;
      const v =
        voices.find((x) => x.lang.replace("_", "-").toLowerCase() === speechLang.toLowerCase()) ??
        voices.find((x) => x.lang.toLowerCase().startsWith(speechLang.slice(0, 2))) ??
        null;
      if (v) u.voice = v;
      u.rate = 1;
      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
    },
    [speechLang, voices],
  );

  const stop = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  };

  const copyText = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || busy) return;
    setInput("");
    const next: Msg[] = [...msgs, { role: "user", content }];
    setMsgs(next);
    setBusy(true);
    try {
      const r = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.filter((m) => !m.error).map(({ role, content }) => ({ role, content })),
          lang,
          provider,
        }),
      });
      const j = await r.json().catch(() => ({}));
      const isErr = !r.ok || (!j.text && !!j.error);
      const reply: Msg = {
        role: "assistant",
        content: j.text ?? j.error ?? `The assistant is unavailable (HTTP ${r.status}). Please try again.`,
        sources: j.sources,
        queries: j.queries,
        model: j.model,
        provider: j.provider,
        error: isErr,
      };
      setMsgs((m) => [...m, reply]);
      if (autoSpeak && j.text && !isErr) speak(j.text);
    } catch (e) {
      setMsgs((m) => [
        ...m,
        { role: "assistant", content: `Network error: ${(e as Error).message}`, error: true },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const listen = () => {
    const W = window as unknown as {
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      SpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) {
      setInput("Voice input is not supported in this browser — try Chrome.");
      return;
    }
    const rec = new Ctor();
    rec.lang = speechLang;
    rec.interimResults = false;
    rec.onresult = (e) => {
      const txt = e.results[0][0].transcript;
      setListening(false);
      send(txt);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true);
    rec.start();
  };

  return (
    <div className="flex h-[calc(100vh-148px)] min-h-[560px] flex-col">
      <PageHeader
        eyebrow={t("nav_ai")}
        title="PuneMove AI Copilot"
        subtitle="Real-time Pune transit assistant grounded with live weather, AQI, flood risk, congestion corridors, metro crowd levels and community reports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5 text-xs">
              {(["auto", "openrouter", "groq", "gemini"] as ProviderChoice[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setProvider(p)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition ${
                    provider === p ? "bg-white/15 text-white" : "text-white/55 hover:text-white"
                  }`}
                >
                  {PROVIDER_LABELS[p]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setAutoSpeak((v) => !v)}
              className={`btn-ghost !px-3 !py-1.5 text-xs ${
                autoSpeak ? "border-[#38bdf8]/50 text-[#38bdf8]" : ""
              }`}
            >
              <IconVolume size={14} />
              <span>{autoSpeak ? "Voice ON" : "Voice OFF"}</span>
            </button>
            {speaking && (
              <button type="button" onClick={stop} className="btn-ghost !px-3 !py-1.5 text-xs">
                Stop audio
              </button>
            )}
            {msgs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  stop();
                  setMsgs([]);
                }}
                className="btn-ghost !px-3 !py-1.5 text-xs"
                title="Clear conversation"
              >
                <IconRefresh size={14} />
                <span>New chat</span>
              </button>
            )}
          </div>
        }
      />

      <div className="glass flex flex-1 flex-col overflow-hidden rounded-2xl">
        <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto p-5">
          {msgs.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center py-6 text-center">
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
                <MetroLogo size={76} showText={false} />
              </div>
              <h2 className="mt-4 font-display text-lg font-semibold text-white">{t("askAnything")}</h2>
              <p className="mt-1 max-w-md text-xs text-white/50">
                Ask about routes, metro fares, auto tariffs, live crowding, weather impact or accessibility across Pune
                and Pimpri-Chinchwad.
              </p>
              <div className="mt-5 grid max-w-2xl gap-2 sm:grid-cols-2">
                {(QUICK[lang] ?? QUICK.en).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => send(q)}
                    className="cursor-pointer rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-left text-xs text-white/80 transition hover:border-[#38bdf8]/40 hover:bg-white/[0.06] hover:text-white"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          <AnimatePresence initial={false}>
            {msgs.map((m, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                    m.role === "user"
                      ? "bg-gradient-to-r from-[#8e2c8c] to-[#1ba3c6] text-white shadow-md"
                      : m.error
                        ? "border border-red-400/30 bg-red-500/10 text-red-100"
                        : "border border-white/[0.08] bg-white/[0.04] text-white/90"
                  }`}
                >
                  {m.role === "assistant" ? (
                    <div className="prose-ai" dangerouslySetInnerHTML={{ __html: md(m.content) }} />
                  ) : (
                    m.content
                  )}
                  {m.role === "assistant" && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-2 text-[11px] text-white/45">
                      <button
                        type="button"
                        onClick={() => speak(m.content)}
                        className="chip cursor-pointer hover:border-white/25 hover:text-white"
                      >
                        <IconVolume size={12} />
                        <span>Play</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(m.content, i)}
                        className="chip cursor-pointer hover:border-white/25 hover:text-white"
                      >
                        {copiedIdx === i ? <IconCheck size={12} /> : <IconCopy size={12} />}
                        <span>{copiedIdx === i ? "Copied" : "Copy"}</span>
                      </button>
                      {m.model && m.model !== "none" && (
                        <span className="chip text-white/60">
                          {m.provider ? `${m.provider} · ` : ""}
                          {m.model}
                        </span>
                      )}
                      {m.queries && m.queries.length > 0 && (
                        <span className="text-white/45">Web: {m.queries.slice(0, 2).join(" · ")}</span>
                      )}
                    </div>
                  )}
                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-white/45">{t("sources")}:</span>
                      {m.sources
                        .slice(0, 6)
                        .filter((s) => safeUrl(s.uri))
                        .map((s, k) => (
                          <a
                            key={k}
                            href={safeUrl(s.uri) ?? "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="chip max-w-[200px] truncate text-[#38bdf8] hover:border-[#38bdf8]/50"
                          >
                            {k + 1}. {s.title}
                          </a>
                        ))}
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {busy && (
            <div className="flex items-center gap-2 text-sm text-white/60">
              <Spinner label="Analysing live Pune city context and generating response…" />
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-center gap-2 border-t border-white/[0.08] bg-black/25 p-3"
        >
          <button
            type="button"
            onClick={listen}
            className={`btn-ghost !px-3 ${listening ? "border-red-400/60 text-red-300" : ""}`}
            title="Voice input"
          >
            <IconMic size={16} />
          </button>
          <input
            className="input flex-1"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? t("listening") : t("askAnything")}
          />
          <button type="submit" className="btn-primary whitespace-nowrap" disabled={busy || !input.trim()}>
            <span>{t("send")}</span>
            <IconSend size={15} />
          </button>
        </form>
      </div>
      <SourceNote>
        Multi-provider routing across OpenRouter, Groq and Google Gemini (server-side keys only). Speech synthesis and
        recognition use the browser Web Speech API ({speechLang}). Verify time-critical disruptions with official Pune
        Metro / PMPML channels.
      </SourceNote>
    </div>
  );
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
}
