// Server-only. Keys are read here and never sent to the browser.
import type { Health } from "./types";

const isSet = (v: string | undefined) => !!v && v.trim() !== "" && !v.startsWith("your-");

export function demoMode(): "auto" | "on" | "off" {
  const v = (process.env.DEMO_MODE ?? "auto").split("#")[0].trim().toLowerCase();
  return v === "on" || v === "off" ? v : "auto";
}

export function sarvamKey(): string | null {
  if (demoMode() === "on") return null;
  return isSet(process.env.SARVAM_API_KEY) ? process.env.SARVAM_API_KEY!.trim() : null;
}

export function anthropicKey(): string | null {
  if (demoMode() === "on") return null;
  return isSet(process.env.ANTHROPIC_API_KEY) ? process.env.ANTHROPIC_API_KEY!.trim() : null;
}

export function claudeModel(): string {
  const m = (process.env.CLAUDE_MODEL ?? "").split("#")[0].trim();
  return m || "claude-sonnet-5-5";
}

export function health(): Health {
  return {
    ok: true,
    stt: sarvamKey() ? "sarvam" : "browser",
    tts: sarvamKey() ? "sarvam" : "browser",
    agent: anthropicKey() ? "claude" : "demo",
    demoMode: demoMode(),
  };
}
