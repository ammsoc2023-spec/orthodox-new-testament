import { requireIdentity } from "../cursor/identity.js";

const MAX_CHARS = 2500;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 30;
const MAX_WINDOW_CHARS = 60000;
const MAX_IN_FLIGHT = 2;

const usage = new Map();
const inFlight = new Map();

export function escapeXml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function sameSite(request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return false;
  return true;
}

function json(status, body) {
  return Response.json(body, { status, headers: { "cache-control": "private, no-store" } });
}

function takeUsage(sub, chars) {
  const now = Date.now();
  let row = usage.get(sub);
  if (!row || now - row.start > WINDOW_MS) {
    row = { start: now, requests: 0, chars: 0 };
    usage.set(sub, row);
  }
  if (row.requests >= MAX_REQUESTS || row.chars + chars > MAX_WINDOW_CHARS) return null;
  row.requests += 1;
  row.chars += chars;
  return row;
}

export async function GET(request) {
  if (!sameSite(request)) return json(403, { error: "forbidden" });
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return json(200, {
    configured: Boolean(process.env.AZURE_SPEECH_KEY),
    voice: "mk-MK-MarijaNeural",
  });
}

export async function POST(request) {
  if (!sameSite(request)) return json(403, { error: "forbidden" });
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json(400, { error: "bad-json" });
  }
  const text = typeof payload?.text === "string" ? payload.text.trim() : "";
  const lang = payload?.lang;
  if ((lang !== "en" && lang !== "mk") || !text) return json(400, { error: "bad-request" });
  if (text.length > MAX_CHARS) return json(413, { error: "too-long" });

  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION || "australiaeast";
  if (!key || !/^[a-z0-9]+$/.test(region)) return json(503, { error: "unconfigured" });
  const flying = inFlight.get(identity.sub) ?? 0;
  if (flying >= MAX_IN_FLIGHT) return json(429, { error: "busy" });
  if (!takeUsage(identity.sub, text.length)) return json(429, { error: "rate" });
  inFlight.set(identity.sub, flying + 1);

  const voice = lang === "mk" ? "mk-MK-MarijaNeural" : "en-AU-NatashaNeural";
  const xmlLang = lang === "mk" ? "mk-MK" : "en-AU";
  const ssml = `<speak version="1.0" xml:lang="${xmlLang}"><voice name="${voice}">${escapeXml(text)}</voice></speak>`;
  try {
    const upstream = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-16khz-32kbitrate-mono-mp3",
        "User-Agent": "study-testament",
      },
      body: ssml,
    });
    if (!upstream.ok) return json(502, { error: "upstream" });
    const audio = await upstream.arrayBuffer();
    return new Response(audio, {
      headers: { "content-type": "audio/mpeg", "cache-control": "private, no-store" },
    });
  } catch {
    return json(502, { error: "upstream" });
  } finally {
    inFlight.set(identity.sub, Math.max(0, (inFlight.get(identity.sub) ?? 1) - 1));
  }
}
