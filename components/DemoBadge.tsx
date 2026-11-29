"use client";
import { useHealth, useVoiceStatus } from "@/lib/client/voice";
import { usePresent } from "@/lib/client/device";

/**
 * Small badge listing each feature that is running in demo / fallback mode (required by the hackathon rules).
 * Only a page opened with ?present=1 (video recordings) hides it.
 */
export default function DemoBadge({ extra }: { extra?: React.ReactNode }) {
  const h = useHealth();
  const v = useVoiceStatus();
  const present = usePresent();
  if (!h || present) return null;
  const notes: string[] = [];
  const voiceDown = !v.sttSarvamOk || !v.ttsSarvamOk;
  if (h.stt === "browser") notes.push("Sarvam key not set — demo mode (browser voice)");
  else if (voiceDown) {
    const why = v.sttReason === "no_credits" || v.ttsReason === "no_credits" ? "no credits" : "unavailable";
    notes.push(`Sarvam ${why} — demo mode (browser voice)`);
  }
  if (h.agent === "demo") notes.push("Claude key not set — demo mode (scripted replies)");
  if (h.demoMode === "on") notes.splice(0, notes.length, "DEMO_MODE=on — demo mode");
  if (!notes.length && !extra) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
      {notes.map((n) => (
        <span key={n} className="rounded bg-yellow-200 px-2 py-1 font-medium text-yellow-950">
          {n}
        </span>
      ))}
      {extra}
    </div>
  );
}
