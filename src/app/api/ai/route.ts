import { NextResponse } from "next/server";
import { getLiveSnapshot } from "@/lib/live";
import { METRO_FACTS, LINE_META, EMERGENCY_NUMBERS } from "@/lib/metro-data";
import { jsonError, rateLimit, readJson, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export type AiProvider = "auto" | "openrouter" | "groq" | "gemini";

const LANG_NAME: Record<string, string> = {
  en: "English (Indian English)",
  hi: "Hindi (Devanagari script)",
  mr: "Marathi (Devanagari script)",
};

interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    groundingMetadata?: {
      webSearchQueries?: string[];
      groundingChunks?: { web?: { uri?: string; title?: string; domain?: string } }[];
    };
    finishReason?: string;
  }[];
  error?: { message?: string; status?: string };
}

interface OpenAICompatResponse {
  model?: string;
  choices?: {
    message?: {
      content?: string | null;
      reasoning?: string | null;
    };
    finish_reason?: string;
  }[];
  error?: { message?: string; code?: string | number };
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface AiResult {
  text: string;
  sources: { uri: string; title: string }[];
  queries: string[];
  model: string;
  provider: Exclude<AiProvider, "auto">;
}

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  return NextResponse.json({
    providers: {
      openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      groq: Boolean(process.env.GROQ_API_KEY?.trim()),
      gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
  });
}

async function callGemini(model: string, key: string, body: unknown) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });
  const json = (await res.json().catch(() => ({}))) as GeminiResponse;
  return { ok: res.ok, status: res.status, json };
}

async function tryGemini(key: string, systemInstruction: string, recent: ChatMessage[]): Promise<{ ok: true; data: AiResult } | { ok: false; error: string }> {
  const contents = recent.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  const baseBody = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents,
    generationConfig: { temperature: 0.35, maxOutputTokens: 1400 },
  };
  const preferred = process.env.GEMINI_MODEL?.trim();
  const candidates = Array.from(
    new Set([preferred, "gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-3.5-flash"].filter(Boolean) as string[]),
  );
  let lastErr = "Gemini unavailable";
  for (const model of candidates) {
    try {
      let r = await callGemini(model, key, { ...baseBody, tools: [{ google_search: {} }] });
      // Some keys have zero Search Grounding quota or unsupported tool on a preview model; retry plain generation.
      if (!r.ok && (/tool|google_search|not supported|quota/i.test(r.json.error?.message ?? "") || r.status === 429)) {
        r = await callGemini(model, key, baseBody);
      }
      if (!r.ok) {
        lastErr = `Gemini (${model}): ${r.json.error?.message ?? r.status}`;
        continue;
      }
      const cand = r.json.candidates?.[0];
      const text = cand?.content?.parts?.map((p) => p.text ?? "").join("").trim();
      if (!text) {
        lastErr = `Gemini (${model}): empty response`;
        continue;
      }
      const sources = (cand?.groundingMetadata?.groundingChunks ?? [])
        .map((c) => c.web)
        .filter((w): w is { uri: string; title?: string; domain?: string } => !!w?.uri)
        .map((w) => ({ uri: w.uri, title: w.title ?? w.domain ?? w.uri }));
      return {
        ok: true,
        data: {
          text,
          sources,
          queries: cand?.groundingMetadata?.webSearchQueries ?? [],
          model,
          provider: "gemini",
        },
      };
    } catch (e) {
      lastErr = `Gemini (${model}): ${(e as Error).message}`;
    }
  }
  return { ok: false, error: lastErr };
}

async function tryOpenAICompat(
  provider: "openrouter" | "groq",
  endpoint: string,
  key: string,
  candidates: string[],
  systemInstruction: string,
  recent: ChatMessage[],
  extraHeaders: Record<string, string> = {},
): Promise<{ ok: true; data: AiResult } | { ok: false; error: string }> {
  let lastErr = `${provider} unavailable`;
  const messages = [
    { role: "system" as const, content: systemInstruction },
    ...recent.map((m) => ({ role: m.role, content: m.content })),
  ];
  for (const model of candidates) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
          ...extraHeaders,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.35,
          max_tokens: 2048,
        }),
        signal: AbortSignal.timeout(28_000),
      });
      const json = (await res.json().catch(() => ({}))) as OpenAICompatResponse;
      if (!res.ok) {
        lastErr = `${provider} (${model}): ${json.error?.message ?? res.status}`;
        continue;
      }
      const content = json.choices?.[0]?.message?.content?.trim();
      if (!content) {
        lastErr = `${provider} (${model}): empty response`;
        continue;
      }
      return {
        ok: true,
        data: {
          text: content,
          sources: [],
          queries: [],
          model: json.model || model,
          provider,
        },
      };
    } catch (e) {
      lastErr = `${provider} (${model}): ${(e as Error).message}`;
    }
  }
  return { ok: false, error: lastErr };
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!rateLimit(`ai:${auth.user.id}`, 25, 60_000)) {
    return jsonError("You're sending messages too quickly. Please wait a moment.", 429);
  }

  const parsed = await readJson(req);
  const lang = typeof parsed?.lang === "string" ? parsed.lang : "en";
  const rawProvider = typeof parsed?.provider === "string" ? parsed.provider : "auto";
  const provider: AiProvider =
    rawProvider === "openrouter" || rawProvider === "groq" || rawProvider === "gemini" ? rawProvider : "auto";

  const messages = (Array.isArray(parsed?.messages) ? parsed.messages : [])
    .filter(
      (m): m is ChatMessage =>
        !!m &&
        typeof m === "object" &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0,
    )
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));

  if (!messages.length) return jsonError("No messages provided.", 400);
  if (messages[messages.length - 1].role !== "user") {
    return jsonError("The last message must come from the user.", 400);
  }

  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!openRouterKey && !groqKey && !geminiKey) {
    return NextResponse.json({
      text: "No AI API keys are configured. Add OPENROUTER_API_KEY, GROQ_API_KEY, or GEMINI_API_KEY to your .env file and restart the server.",
      sources: [],
      queries: [],
      model: "none",
      provider: "none",
    });
  }

  const live = await getLiveSnapshot().catch(() => null);
  const nowIST = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "full",
    timeStyle: "short",
  });
  const liveContext = live
    ? `LIVE CITY CONTEXT (fetched ${nowIST} IST):
- Weather (Open-Meteo): ${live.weather ? `${live.weather.description}, ${live.weather.temp}°C, rain ${live.weather.precipitation} mm/h, humidity ${live.weather.humidity}%` : "unavailable"}
- Air quality: ${live.air ? `US AQI ${live.air.aqi} (${live.air.category}), PM2.5 ${live.air.pm25}` : "unavailable"}
- River/flood (GloFAS): ${live.flood ? `${live.flood.risk} risk, discharge ${live.flood.dischargeToday} m³/s` : "unavailable"}
- Modelled road congestion index: ${live.traffic.index}/100 (${live.traffic.label}); worst corridors: ${live.traffic.corridors.slice(0, 4).map((c) => `${c.name} (${c.level}, +${c.delayMin} min)`).join("; ")}
- Metro ${live.metroOpen ? "running" : "closed"}; ${live.isPeak ? "peak hour" : "off-peak"}; most crowded stations: ${live.crowd.stations.slice(0, 5).map((s) => `${s.name} (${s.level})`).join(", ")}
- Active alerts: ${live.alerts.slice(0, 8).map((a) => `[${a.severity}] ${a.title} (${a.source})`).join(" | ") || "none"}
- Recent community reports: ${live.reports.slice(0, 8).map((r) => `${r.type} @ ${r.area}: ${r.title}`).join(" | ") || "none"}
- NASA EONET events near Maharashtra: ${live.nasaEvents.slice(0, 3).map((e) => `${e.category}: ${e.title} (${e.distanceKm} km)`).join("; ") || "none"}`
    : "LIVE CITY CONTEXT: unavailable right now.";

  const systemInstruction = `You are "PuneMove Copilot", an expert urban-mobility assistant for Pune & Pimpri-Chinchwad, India.
Answer in ${LANG_NAME[lang] ?? "English"}. Be concise, practical and structured (short bullets, bold key facts). Always give concrete next steps (which line/station/bus hub, approximate time, fare, last-mile option).
If uncertain about live breaking events outside the context below, state that clearly and advise verifying via the official Pune Metro app / 1800 270 5501 / PMPML app / Pune Traffic Police.

VERIFIED REFERENCE FACTS:
- Pune Metro operator: ${METRO_FACTS.operator}. Hours ${METRO_FACTS.firstTrain}–${METRO_FACTS.lastTrain}. Headway ~${METRO_FACTS.peakHeadwayMin} min peak / ${METRO_FACTS.offPeakHeadwayMin}–15 min off-peak. Fares ₹${METRO_FACTS.fareMin}–₹${METRO_FACTS.fareMax} (Purple & Aqua). Interchange: ${METRO_FACTS.interchange}.
- ${LINE_META.purple.name}: ${LINE_META.purple.from} → ${LINE_META.purple.to}, ${LINE_META.purple.stations} stations, ${LINE_META.purple.lengthKm} km, ~${LINE_META.purple.endToEndMinutes} min end-to-end. Underground Shivajinagar–Swargate.
- ${LINE_META.aqua.name}: ${LINE_META.aqua.from} → ${LINE_META.aqua.to}, ${LINE_META.aqua.stations} stations, ${LINE_META.aqua.lengthKm} km, ~${LINE_META.aqua.endToEndMinutes} min.
- ${LINE_META.pink.name}: ${LINE_META.pink.status}
- Tickets: ${METRO_FACTS.ticketChannels.join("; ")}. Customer care ${METRO_FACTS.customerCare}.
- Auto-rickshaw tariff (Pune RTA, from 1 Sep 2026): ₹30 for first 1.5 km, then ₹20/km, +25% between midnight and 5 am.
- Emergency: ${EMERGENCY_NUMBERS.slice(0, 6).map((e) => `${e.label} ${e.number}`).join(", ")}.
- Accessibility: all metro stations have lifts, escalators, tactile paths, wheelchairs on request.

${liveContext}

Never invent live bus timings or claim sensor-grade traffic data; describe modelled indicators as estimates.`;

  let recent = messages.slice(-12);
  while (recent.length && recent[0].role !== "user") recent = recent.slice(1);

  const openRouterModels = Array.from(
    new Set([process.env.OPENROUTER_MODEL?.trim(), "openrouter/auto", "openai/gpt-4o-mini", "meta-llama/llama-3.3-70b-instruct"].filter(Boolean) as string[]),
  );
  const groqModels = Array.from(
    new Set([process.env.GROQ_MODEL?.trim(), "openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"].filter(Boolean) as string[]),
  );

  const runOpenRouter = () =>
    openRouterKey
      ? tryOpenAICompat(
          "openrouter",
          "https://openrouter.ai/api/v1/chat/completions",
          openRouterKey,
          openRouterModels,
          systemInstruction,
          recent,
          { "HTTP-Referer": "https://punemove.local", "X-Title": "PuneMove Urban Mobility OS" },
        )
      : Promise.resolve({ ok: false as const, error: "OPENROUTER_API_KEY not configured" });

  const runGroq = () =>
    groqKey
      ? tryOpenAICompat(
          "groq",
          "https://api.groq.com/openai/v1/chat/completions",
          groqKey,
          groqModels,
          systemInstruction,
          recent,
        )
      : Promise.resolve({ ok: false as const, error: "GROQ_API_KEY not configured" });

  const runGemini = () =>
    geminiKey
      ? tryGemini(geminiKey, systemInstruction, recent)
      : Promise.resolve({ ok: false as const, error: "GEMINI_API_KEY not configured" });

  const order: (() => Promise<{ ok: true; data: AiResult } | { ok: false; error: string }>)[] =
    provider === "openrouter"
      ? [runOpenRouter]
      : provider === "groq"
        ? [runGroq]
        : provider === "gemini"
          ? [runGemini]
          : [runOpenRouter, runGroq, runGemini];

  const errors: string[] = [];
  for (const run of order) {
    const res = await run();
    if (res.ok) return NextResponse.json(res.data);
    errors.push(res.error);
  }

  return NextResponse.json({ error: errors.join(" | ") || "AI assistant is temporarily unavailable." }, { status: 502 });
}
