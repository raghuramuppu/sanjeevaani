"use client";
import { useEffect, useRef, useState } from "react";
import MicButton, { type MicState } from "./MicButton";
import { startListening, useHealth, type ListenSession } from "@/lib/client/voice";
import { usePresent } from "@/lib/client/device";
import { TIME_LABEL } from "@/lib/i18n";
import script from "@/data/demo-script.json";
import type { Visit } from "@/lib/types";

/** Doctor dictates the prescription by voice -> AI structures it -> doctor reviews -> sends to patient. */
export default function RxPanel({ visit }: { visit: Visit }) {
  const health = useHealth();
  const present = usePresent(); // ?present=1 (video recordings) hides demo-mode notes
  const [text, setText] = useState(visit.dictation ?? "");
  const [mic, setMic] = useState<MicState>("idle");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const session = useRef<ListenSession | null>(null);
  const base = useRef("");

  // Reset when switching patients.
  useEffect(() => {
    setText(visit.dictation ?? "");
    setNote("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit.id]);

  const onStart = async () => {
    base.current = text ? text.trim() + " " : "";
    setMic("listening");
    session.current = await startListening("en", {
      demoText: script.prescription.dictation_example,
      onInterim: (s) => setText(base.current + s),
      onAutoStop: () => onStop(),
    });
  };
  const onStop = async () => {
    const s = session.current;
    session.current = null;
    if (!s) return;
    setMic("thinking");
    const r = await s.stop();
    setMic("idle");
    if (r.text) setText(base.current + r.text);
    else setNote(r.error === "mic_blocked" ? "Microphone blocked — allow it in the browser." : "Didn't catch that — try again.");
  };

  const call = async (task: "prescription_draft" | "prescription_send") => {
    setBusy(true);
    setNote("");
    try {
      const r = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, visitId: visit.id, text }),
      });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error ?? "failed");
      if (task === "prescription_draft" && out.agent === "demo" && !present)
        setNote(
          health?.agent === "claude"
            ? "Claude unavailable — showing the scripted demo prescription."
            : "Claude key not set — demo mode: showing the scripted demo prescription, not your dictation.",
        );
    } catch (e) {
      setNote(`Error: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const draft = visit.prescriptionDraft;
  const sent = visit.status === "prescribed";

  return (
    <div className="rounded-lg border border-gray-300 p-4">
      <h2 className="mb-2 text-lg font-bold">Prescription (dictate)</h2>
      <p className="mb-3 text-sm text-gray-600">
        Say each medicine with strength, <b>what it looks like</b>, when and how many days — e.g. “{script.prescription.dictation_example.split(". ")[0]}.”
      </p>
      <div className="flex flex-col items-start gap-3 sm:flex-row">
        <MicButton size="md" state={busy ? "thinking" : mic} onStart={onStart} onStop={onStop} label="Dictate prescription" />
        <div className="w-full">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            className="w-full rounded border border-gray-300 p-2"
            placeholder={mic === "listening" ? "Listening…" : "Tap the mic and dictate, or type"}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!text.trim() || busy}
              onClick={() => call("prescription_draft")}
              className="rounded bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Working…" : "Make patient instructions"}
            </button>
            {!text && (
              <button type="button" onClick={() => setText(script.prescription.dictation_example)} className="rounded bg-gray-200 px-3 py-2 text-sm">
                Use example dictation
              </button>
            )}
          </div>
          {note && <p className="mt-2 text-sm text-amber-800">{note}</p>}
        </div>
      </div>

      {draft && (
        <div className="mt-4 rounded border border-blue-200 bg-blue-50 p-3">
          <div className="mb-2 font-semibold">Review before sending — this is what the patient will hear and see</div>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-gray-500">
                <th className="py-1 pr-2">Medicine</th>
                <th className="pr-2">Looks like</th>
                <th className="pr-2">Dose / when</th>
                <th className="pr-2">Days</th>
                <th>Patient hears</th>
              </tr>
            </thead>
            <tbody>
              {draft.medicines.map((m, i) => (
                <tr key={i} className="border-t border-blue-200 align-top">
                  <td className="py-1 pr-2 font-medium">{m.name}</td>
                  <td className="pr-2">{m.looks_like}</td>
                  <td className="pr-2">
                    {m.dose} · {m.times.map((x) => TIME_LABEL.en[x]).join(", ")}
                  </td>
                  <td className="pr-2">{m.days}</td>
                  <td>{m.patient_explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {draft.advice_patient_language && <p className="mt-2 text-sm">Advice: {draft.advice_patient_language}</p>}
          {draft.follow_up_days > 0 && <p className="text-sm">Follow-up: {draft.follow_up_days} days</p>}
          <button
            type="button"
            disabled={busy || sent}
            onClick={() => call("prescription_send")}
            className="mt-3 rounded bg-green-700 px-4 py-2 font-semibold text-white disabled:opacity-60"
          >
            {sent ? "✓ Sent to patient" : "Send to patient"}
          </button>
        </div>
      )}
    </div>
  );
}
