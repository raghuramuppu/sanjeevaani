"use client";
import { useCallback, useRef, useState } from "react";
import MicButton, { type MicState } from "./MicButton";
import DemoBadge from "./DemoBadge";
import { speak, startListening, stopSpeaking, type ListenSession } from "@/lib/client/voice";
import { t } from "@/lib/i18n";
import { LANGS, type Lang } from "@/lib/types";

type Step = "lang" | "talk";

export default function PatientApp() {
  const [lang, setLang] = useState<Lang>("hi");
  const [step, setStep] = useState<Step>("lang");
  const [mic, setMic] = useState<MicState>("idle");
  const [prompt, setPrompt] = useState("");
  const [heard, setHeard] = useState("");
  const session = useRef<ListenSession | null>(null);

  const say = useCallback(async (text: string, l: Lang) => {
    setPrompt(text);
    setMic("speaking");
    await speak(text, l);
    setMic((m) => (m === "speaking" ? "idle" : m));
  }, []);

  const pickLang = (l: Lang) => {
    setLang(l);
    setStep("talk");
    say(t(l, "greet"), l);
  };

  const onStart = async () => {
    stopSpeaking();
    setHeard("");
    setMic("listening");
    session.current = await startListening(lang, {
      onInterim: setHeard,
      onAutoStop: () => onStop(),
    });
  };

  const onStop = async () => {
    const s = session.current;
    session.current = null;
    if (!s) return;
    setMic("thinking");
    const r = await s.stop();
    if (!r.text) {
      setMic("idle");
      say(t(lang, r.error === "mic_blocked" ? "micBlocked" : "didntHear"), lang);
      return;
    }
    setHeard(r.text);
    setMic("idle");
    // Phase 1: echo back what we heard.
    say(`${t(lang, "youSaid")}: ${r.text}`, lang);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center gap-6 px-4 py-6 text-center">
      <DemoBadge />
      {step === "lang" && (
        <section className="flex w-full flex-1 flex-col items-center justify-center gap-6">
          <h1 className="text-4xl font-bold">{t("hi", "chooseLang")}</h1>
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => pickLang(l)}
              className={`w-full rounded-2xl px-6 py-6 text-4xl font-bold shadow-lg ${
                l === "hi" ? "bg-green-700 text-white ring-8 ring-green-300" : "bg-gray-100 text-gray-900"
              }`}
            >
              {t(l, "langName")}
            </button>
          ))}
        </section>
      )}

      {step === "talk" && (
        <section className="flex w-full flex-1 flex-col items-center justify-center gap-6">
          <p className="text-3xl font-semibold leading-snug">{prompt}</p>
          <MicButton state={mic} onStart={onStart} onStop={onStop} label={t(lang, "tapToSpeak")} />
          <p className="text-2xl">
            {mic === "listening" ? t(lang, "listening") : mic === "thinking" ? t(lang, "thinking") : t(lang, "tapToSpeak")}
          </p>
          {heard && (
            <div className="w-full rounded-xl border-4 border-gray-300 p-4 text-left text-2xl">
              <div className="text-lg text-gray-600">{t(lang, "youSaid")}</div>
              {heard}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
