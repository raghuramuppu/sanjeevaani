import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const isSet = (v: string | undefined) =>
  !!v && !v.startsWith("your-") && v.trim() !== "";

export async function GET() {
  const sarvam = isSet(process.env.SARVAM_API_KEY);
  const anthropic = isSet(process.env.ANTHROPIC_API_KEY);
  return NextResponse.json({
    ok: true,
    keys: { sarvam, anthropic },
    demoMode: process.env.DEMO_MODE ?? "auto",
    model: process.env.CLAUDE_MODEL ?? "claude-sonnet-5-5",
  });
}
