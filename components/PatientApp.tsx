"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import MicButton, { type MicState } from "./MicButton";
import DemoBadge from "./DemoBadge";
import EmergencyScreen from "./EmergencyScreen";
import { canListen, speak, startListening, stopSpeaking, useHealth, type ListenSession } from "@/lib/client/voice";
import { readUrlFlags } from "@/lib/client/device";
import RoutingCard from "./RoutingCard";
import MedicineExplainer, { spokenRx } from "./MedicineExplainer";
import { INSURANCE_KEYS, t } from "@/lib/i18n";
import { LANGS, type Insurance, type Lang, type Profile, type Visit } from "@/lib/types";
import script from "@/data/demo-script.json";

function detectLang(text: string): Lang | null {
  const s = text.toLowerCase();
  if (/(तेलुगु|telugu|తెలుగు)/.test(s)) return "te";
  if (/(इंग्लिश|अंग्रेज|english|ఇంగ్లీష్)/.test(s)) return "en";
  if (/(हिंदी|हिन्दी|hindi|హిందీ)/.test(s)) return "hi";
  return null;
}

type Step ="lang" | "intake" | "emergency" | "insurance" | "routed" | "medicines";

export default function PatientApp() {
  const health = useHealth();
  const [lang, setLang] = useState<Lang>("hi");
  const [step, setStep] = useState<Step>("lang");
  const [visit, setVisit] = useState<Visit | null>(null);
  const [mic, setMic] = useState<MicState>("idle");
  const [prompt, setPrompt] = useState("");
  const [heard, setHeard] = useState("");
  const [pending, setPending] = useState(""); // transcript awaiting ✓ / ↺
  const [hintSpoken, setHintSpoken] = useState(false);
  const [demoPath, setDemoPath] = useState<"normal" | "redflag">("normal");
  const [isDemoVoice, setIsDemoVoice] = useState(false);
  const [agentNote, setAgentNote] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [present, setPresent] = useState(false);
  const session = useRef<ListenSession | null>(null);
  const answers = useRef(0);

  useEffect(() => {
    canListen().then((s) => setIsDemoVoice(s === "demo"));
  }, [health]);

  // Family setup done earlier on this device -> load her profile (name, language, insurance from health records).
  useEffect(() => {
    const flags = readUrlFlags();
    setPresent(flags.present);
    if (flags.path === "redflag") setDemoPath("redflag");
    if (!flags.profile) return;
    fetch(`/api/profile?id=${flags.profile}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p: Profile | null) => {
        if (p) {
          setProfile(p);
          setLang(p.lang);
        }
      })
      .catch(() => {});
  }, []);

  // After routing, wait for the doctor's prescription.
  useEffect(() => {
    if (step !== "routed" || !visit) return;
    const id = setInterval(async () => {
      try {
        const r = await fetch(`/api/visit?id=${visit.id}`, { cache: "no-store" });
        if (!r.ok) return;
        const v: Visit = await r.json();
        if (v.prescription) {
          clearInterval(id);
          setVisit(v);
          setStep("medicines");
          window.scrollTo({ top: 0 });
          speak(spokenRx(v.prescription, lang), lang);
        }
      } catch {}
    }, 3000);
    return () => clearInterval(id);
  }, [step, visit, lang]);

  const say = useCallback(async (text: string, l: Lang) => {
    setPrompt(text);
    setMic("speaking");
    await speak(text, l);
    setMic((m) => (m === "speaking" ? "idle" : m));
  }, []);

  const pickLang = async (l: Lang) => {
    setLang(l);
    setMic("thinking");
    const res = await fetch("/api/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lang: l, profileId: profile?.id }),
    });
    const v: Visit = await res.json();
    setVisit(v);
    answers.current = 0;
    setStep("intake");
    say(v.transcript[0]?.text ?? t(l, "greet"), l); // greeting by name when a profile exists
  };

  // Voice language pick: say "हिंदी" / "తెలుగు" / "English".
  const [langMic, setLangMic] = useState<MicState>("idle");
  const langSession = useRef<ListenSession | null>(null);
  const startLangVoice = async () => {
    setLangMic("listening");
    langSession.current = await startListening("hi", { demoText: "हिंदी", onAutoStop: () => stopLangVoice() });
  };
  const stopLangVoice = async () => {
    const s = langSession.current;
    langSession.current = null;
    if (!s) return;
    setLangMic("thinking");
    const r = await s.stop();
    setLangMic("idle");
    const picked = detectLang(r.text);
    if (picked) pickLang(picked);
    else speak(t("hi", "chooseLangSpoken"), "hi");
  };

  const demoText = () => {
    const list = script.sample_answers[demoPath][lang];
    return list[Math.min(answers.current, list.length - 1)];
  };

  const onStart = async () => {
    stopSpeaking();
    setHeard("");
    setPending("");
    setMic("listening");
    session.current = await startListening(lang, {
      demoText: demoText(),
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
    setMic("idle");
    if (!r.text) {
      say(t(lang, r.error === "mic_blocked" ? "micBlocked" : "didntHear"), lang);
      return;
    }
    setHeard(r.text);
    setPending(r.text);
    if (!hintSpoken) {
      setHintSpoken(true);
      speak(t(lang, "confirmHint"), lang); // keep the question on screen; hint shown under the card
    }
  };

  const send = async (choice?: Insurance) => {
    if (!visit || (!pending && !choice)) return;
    const text = choice ? "" : pending;
    stopSpeaking();
    setPending("");
    setMic("thinking");
    answers.current++;
    const task = step === "insurance" ? "insurance" : "intake";
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, visitId: visit.id, text, choice }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error);
      setVisit(out.visit);
      setAgentNote(health?.agent === "claude" && out.agent === "demo" ? "Claude unavailable — demo mode" : "");
      setHeard("");
      setMic("idle");
      if (out.step === "emergency") setStep("emergency");
      else if (out.step === "insurance") setStep("insurance");
      else if (out.step === "routed") setStep("routed");
      say(out.say, lang);
    } catch {
      setMic("idle");
      say(t(lang, "didntHear"), lang);
    }
  };

  const restart = () => {
    stopSpeaking();
    setStep("lang");
    setVisit(null);
    setHeard("");
    setPending("");
    setPrompt("");
    setDemoPath("normal");
  };

  if (step === "emergency") {
    return (
      <EmergencyScreen
        lang={lang}
        notified={visit?.familyNotified}
        onRepeat={() => speak(t(lang, "emergencySpoken"), lang)}
        onRestart={restart}
      />
    );
  }

  const status =
    mic === "listening" ? t(lang, "listening") : mic === "thinking" ? t(lang, "thinking") : t(lang, "tapToSpeak");

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center gap-5 px-4 py-5 text-center">
      <DemoBadge
        extra={
          <>
            {agentNote && <span className="rounded bg-yellow-200 px-2 py-1 font-medium text-yellow-950">{agentNote}</span>}
            {health?.agent === "demo" && !present && step === "intake" && answers.current === 0 && (
              <button
                type="button"
                onClick={() => setDemoPath((p) => (p === "normal" ? "redflag" : "normal"))}
                className={`rounded px-2 py-1 font-medium ${demoPath === "redflag" ? "bg-red-600 text-white" : "bg-gray-200"}`}
              >
                {t(lang, "demoEmergency")}
                {demoPath === "redflag" ? " ✓" : ""}
              </button>
            )}
          </>
        }
      />

      {step === "lang" && (
        <section className="flex w-full flex-1 flex-col items-center justify-center gap-6">
          {profile && (
            <div className="w-full rounded-2xl border-4 border-green-700 bg-green-50 p-4 text-left">
              <div className="text-3xl font-bold">
                {profile.name} · {profile.age}
              </div>
              <div className="mt-1 text-xl text-green-900">
                ✓ {t(profile.lang, `ins_${profile.insurance}`)} · {t(profile.lang, "recordTag")}
              </div>
              {profile.family[0] && (
                <div className="text-xl text-gray-700">👨 {t(profile.lang, "profileFamily", { name: profile.family[0].name })}</div>
              )}
            </div>
          )}
          <h1 className="text-4xl font-bold">{t("hi", "chooseLang")}</h1>
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              disabled={mic === "thinking"}
              onClick={() => pickLang(l)}
              className={`w-full rounded-2xl px-6 py-6 text-4xl font-bold shadow-lg ${
                l === lang ? "bg-green-700 text-white ring-8 ring-green-300" : "bg-gray-100 text-gray-900"
              }`}
            >
              {t(l, "langName")}
            </button>
          ))}
          <div className="mt-2 flex flex-col items-center gap-2">
            <MicButton
              size="md"
              state={langMic}
              onStart={startLangVoice}
              onStop={stopLangVoice}
              label="हिंदी, తెలుగు, English — बोलकर चुनें"
            />
            <p className="text-xl text-gray-700">🎤 “हिंदी” / “తెలుగు” / “English”</p>
          </div>
          <a href="/setup" className="text-lg text-gray-500 underline">
            {t(lang, "setupLink")}
          </a>
        </section>
      )}

      {(step === "intake" || step === "insurance") && (
        <section className="flex w-full flex-1 flex-col items-center justify-center gap-5">
          <p className="text-3xl font-semibold leading-snug" aria-live="polite">
            {prompt}
          </p>

          {pending ? (
            <div className="w-full rounded-2xl border-4 border-blue-300 bg-blue-50 p-4 text-left">
              <div className="text-lg text-gray-600">{t(lang, "youSaid")}</div>
              <div className="text-2xl font-medium">{pending}</div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => send()} className="rounded-xl bg-green-700 py-5 text-2xl font-bold text-white">
                  ✓ {t(lang, "ok")}
                </button>
                <button type="button" onClick={onStart} className="rounded-xl bg-gray-200 py-5 text-2xl font-bold">
                  ↺ {t(lang, "again")}
                </button>
              </div>
              <p className="mt-3 text-lg text-gray-600">{t(lang, "confirmHint")}</p>
            </div>
          ) : (
            <>
              <MicButton state={mic} onStart={onStart} onStop={onStop} label={t(lang, "tapToSpeak")} />
              <p className="text-2xl">{status}</p>
              {heard && <p className="w-full rounded-xl bg-gray-100 p-3 text-2xl">{heard}</p>}
              {isDemoVoice && !present && <p className="text-base text-gray-600">{t(lang, "demoHint")}</p>}
            </>
          )}
          {step === "insurance" && !pending && (
            <div className="grid w-full gap-3">
              {INSURANCE_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={mic === "thinking"}
                  onClick={() => send(k)}
                  className="rounded-2xl border-4 border-gray-300 bg-white py-4 text-2xl font-bold shadow"
                >
                  {k === "pmjay" ? "🟩 " : k === "esic" ? "🟦 " : "✖️ "}
                  {t(lang, `ins_${k}`)}
                </button>
              ))}
            </div>
          )}
          <p className="text-lg text-gray-600">{t(lang, "notDiagnosis")}</p>
        </section>
      )}

      {step === "routed" && visit?.routing && (
        <RoutingCard
          lang={lang}
          routing={visit.routing}
          insurance={visit.insurance}
          fromRecord={visit.insuranceSource === "health_record"}
          onRepeat={() => say(visit.routing!.spoken, lang)}
        />
      )}
      {step === "routed" && visit?.familyNotified && (
        <p className="rounded-full bg-blue-100 px-4 py-2 text-xl font-semibold text-blue-900">
          👨 {t(lang, "familyChip", { name: visit.familyNotified })}
        </p>
      )}
      {step === "medicines" && visit?.prescription && (
        <>
          <MedicineExplainer
            rx={visit.prescription}
            lang={lang}
            onRepeat={() => speak(spokenRx(visit.prescription!, lang), lang)}
          />
          <button type="button" onClick={restart} className="text-lg text-gray-500 underline">
            {t(lang, "restart")}
          </button>
        </>
      )}

      {step === "routed" && (
        <>
          <p className="text-2xl font-semibold">⏳ {t(lang, "waitingDoctor")}</p>
          <p className="text-lg text-gray-600">{t(lang, "notDiagnosis")}</p>
          <button type="button" onClick={restart} className="text-lg text-gray-500 underline">
            {t(lang, "restart")}
          </button>
        </>
      )}
    </main>
  );
}
