import { NextResponse } from "next/server";
import { synthesize, SarvamError } from "@/lib/providers/sarvam";
import { sarvamKey } from "@/lib/config";
import { LANGS, type Lang } from "@/lib/types";
import { rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// POST {text, lang} -> audio/mpeg. 503 {fallback:true} means: use speechSynthesis.
export async function POST(req: Request) {
  if (!sarvamKey()) {
    return NextResponse.json({ fallback: true, reason: "no_key" }, { status: 503 });
  }
  const limited = rateLimit(req, "voice");
  if (limited) return limited;
  try {
    const body = await req.json();
    const text = String(body?.text ?? "").trim();
    const lang: Lang = (LANGS as string[]).includes(body?.lang) ? body.lang : "hi";
    if (!text) return NextResponse.json({ error: "no text" }, { status: 400 });
    const audio = await synthesize(text, lang);
    return new NextResponse(new Uint8Array(audio), {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch (e) {
    const err = e as SarvamError;
    console.error("[tts] sarvam failed:", err.status, err.code, err.message);
    return NextResponse.json(
      { fallback: true, reason: err.code === "insufficient_quota_error" ? "no_credits" : "error" },
      { status: 503 },
    );
  }
}
