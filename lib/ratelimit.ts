// Simple in-memory sliding-window rate limit per IP (single container).
import { NextResponse } from "next/server";

const LIMITS = {
  ai: { max: 30, windowMs: 60 * 60 * 1000 }, // Claude calls
  voice: { max: 200, windowMs: 60 * 60 * 1000 }, // Sarvam STT+TTS (a visit uses ~15)
} as const;

type Bucket = keyof typeof LIMITS;
const g = globalThis as unknown as { __rl?: Map<string, number[]> };
const hits = (g.__rl ??= new Map());

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
}

/** Returns a 429 response when over the limit, otherwise null (and records the hit). */
export function rateLimit(req: Request, bucket: Bucket): NextResponse | null {
  const { max, windowMs } = LIMITS[bucket];
  const key = `${bucket}:${clientIp(req)}`;
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t: number) => now - t < windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    const retry = Math.ceil((windowMs - (now - list[0])) / 1000);
    return NextResponse.json(
      { error: "rate_limited", retryAfterSec: retry },
      { status: 429, headers: { "Retry-After": String(retry) } },
    );
  }
  list.push(now);
  hits.set(key, list);
  return null;
}

/** Non-recording check, used where we want to fall back to demo instead of failing. */
export function overLimit(req: Request, bucket: Bucket): boolean {
  return rateLimit(req, bucket) !== null;
}
