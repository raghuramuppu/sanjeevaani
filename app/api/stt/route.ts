import { NextResponse } from "next/server";
import { transcribe, SarvamError } from "@/lib/providers/sarvam";
import { sarvamKey } from "@/lib/config";
import { LANGS, type Lang } from "@/lib/types";
import { rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// POST multipart: audio (file), lang (hi|te|en|unknown)
// 503 {fallback:true} means: use the browser recogniser instead.
export async function POST(req: Request) {
  if (!sarvamKey()) {
    return NextResponse.json({ fallback: true, reason: "no_key" }, { status: 503 });
  }
  const limited = rateLimit(req, "voice");
  if (limited) return limited;
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    const langRaw = String(form.get("lang") ?? "hi");
    const lang = (LANGS as string[]).includes(langRaw) ? (langRaw as Lang) : "unknown";
    if (!(audio instanceof Blob) || audio.size === 0) {
      return NextResponse.json({ error: "no audio" }, { status: 400 });
    }
    if (audio.size > 5_000_000) {
      return NextResponse.json({ error: "audio too long" }, { status: 413 });
    }
    const type = audio.type || "audio/webm";
    const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : type.includes("wav") ? "wav" : "webm";
    const out = await transcribe(audio, `speech.${ext}`, lang as Lang | "unknown");
    return NextResponse.json({ transcript: out.transcript, language: out.language, provider: "sarvam" });
  } catch (e) {
    const err = e as SarvamError;
    console.error("[stt] sarvam failed:", err.status, err.code, err.message);
    return NextResponse.json(
      { fallback: true, reason: err.code === "insufficient_quota_error" ? "no_credits" : "error" },
      { status: 503 },
    );
  }
}
