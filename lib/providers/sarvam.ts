// Sarvam AI REST client (server-only).
// Docs checked 2026-11-29: https://docs.sarvam.ai/api-reference-docs/speech-to-text/transcribe
// and https://docs.sarvam.ai/api-reference-docs/text-to-speech/convert
import { sarvamKey } from "../config";
import { LOCALE, type Lang } from "../types";

const BASE = "https://api.sarvam.ai";
const STT_MODEL = "saaras:v4";
const TTS_MODEL = "bulbul:v3";
const SPEAKER: Record<Lang, string> = { hi: "priya", te: "kavitha", en: "priya" };

export class SarvamError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function fail(res: Response): Promise<never> {
  let code = "error";
  let message = `Sarvam HTTP ${res.status}`;
  try {
    const j = await res.json();
    code = j?.error?.code ?? code;
    message = j?.error?.message ?? message;
  } catch {}
  throw new SarvamError(res.status, code, message);
}

export async function transcribe(
  audio: Blob,
  filename: string,
  lang: Lang | "unknown",
): Promise<{ transcript: string; language: string | null }> {
  const key = sarvamKey();
  if (!key) throw new SarvamError(0, "no_key", "SARVAM_API_KEY not set");
  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model", STT_MODEL);
  form.append("language_code", lang === "unknown" ? "unknown" : LOCALE[lang]);
  const res = await fetch(`${BASE}/speech-to-text`, {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) await fail(res);
  const j = await res.json();
  return { transcript: String(j.transcript ?? ""), language: j.language_code ?? null };
}

export async function synthesize(text: string, lang: Lang): Promise<Buffer> {
  const key = sarvamKey();
  if (!key) throw new SarvamError(0, "no_key", "SARVAM_API_KEY not set");
  const res = await fetch(`${BASE}/text-to-speech`, {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      text: text.slice(0, 2500),
      language_code: LOCALE[lang],
      model: TTS_MODEL,
      speaker: SPEAKER[lang],
      pace: 0.85, // slower for elderly listeners
      output_audio_codec: "mp3",
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) await fail(res);
  const j = await res.json();
  const audios: string[] = j.audios ?? [];
  return Buffer.from(audios.join(""), "base64");
}
