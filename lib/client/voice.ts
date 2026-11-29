"use client";
// Browser-side voice I/O. Order of preference:
//   TTS: Sarvam (/api/tts) -> browser speechSynthesis -> silent (text stays on screen)
//   STT: Sarvam (/api/stt via MediaRecorder) -> browser SpeechRecognition -> scripted demo text
import { useEffect, useState, useSyncExternalStore } from "react";
import { LOCALE, type Health, type Lang } from "../types";

// ---------- runtime status (for the demo badge) ----------
type Status = { sttSarvamOk: boolean; ttsSarvamOk: boolean; sttReason?: string; ttsReason?: string };
let status: Status = { sttSarvamOk: true, ttsSarvamOk: true };
const subs = new Set<() => void>();
function setStatus(p: Partial<Status>) {
  status = { ...status, ...p };
  subs.forEach((f) => f());
}
export function useVoiceStatus(): Status {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => status,
    () => status,
  );
}

// ---------- health ----------
let healthCache: Promise<Health | null> | null = null;
export function getHealth(): Promise<Health | null> {
  healthCache ??= fetch("/api/health", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return healthCache;
}
export function useHealth(): Health | null {
  const [h, setH] = useState<Health | null>(null);
  useEffect(() => {
    getHealth().then(setH);
  }, []);
  return h;
}

// ---------- TTS ----------
let currentAudio: HTMLAudioElement | null = null;
let speakToken = 0;

export function stopSpeaking() {
  speakToken++;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const loc = LOCALE[lang].toLowerCase();
  const base = loc.slice(0, 2);
  return (
    voices.find((v) => v.lang.toLowerCase().replace("_", "-") === loc) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(base))
  );
}

function browserSpeak(text: string, lang: Lang, token: number): Promise<void> {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE[lang];
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.rate = 0.9;
    const guard = setTimeout(resolve, text.length * 140 + 3000);
    u.onend = u.onerror = () => {
      clearTimeout(guard);
      resolve();
    };
    if (token !== speakToken) return resolve();
    window.speechSynthesis.speak(u);
  });
}

/** Speak text in the patient's language. Resolves when finished (or stopped). */
export async function speak(text: string, lang: Lang): Promise<void> {
  if (!text) return;
  stopSpeaking();
  const token = speakToken;
  const h = await getHealth();
  if (h?.tts === "sarvam" && status.ttsSarvamOk) {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang }),
      });
      if (res.ok) {
        const blob = await res.blob();
        if (token !== speakToken) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        currentAudio = audio;
        await new Promise<void>((resolve) => {
          audio.onended = audio.onerror = audio.onpause = () => resolve();
          audio.play().catch(() => resolve());
        });
        URL.revokeObjectURL(url);
        return;
      }
      const j = await res.json().catch(() => ({}));
      if (res.status === 503 || res.status === 429) {
        setStatus({ ttsSarvamOk: false, ttsReason: j.reason ?? "rate_limited" });
        // Same Sarvam account: out of credits for TTS means STT will fail too.
        if (j.reason === "no_credits") setStatus({ sttSarvamOk: false, sttReason: j.reason });
      }
    } catch {
      /* network: fall through to browser */
    }
  }
  if (token !== speakToken) return;
  await browserSpeak(text, lang, token);
}

// ---------- STT ----------
export type ListenSource = "sarvam" | "browser" | "demo";
export interface ListenResult {
  text: string;
  source: ListenSource;
  error?: "no_speech" | "mic_blocked" | "retry";
}
export interface ListenSession {
  source: ListenSource;
  stop: () => Promise<ListenResult>;
  cancel: () => void;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecognition = any;
function getRecognitionCtor(): (new () => AnyRecognition) | null {
  if (typeof window === "undefined") return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export async function canListen(): Promise<ListenSource> {
  const h = await getHealth();
  if (h?.stt === "sarvam" && status.sttSarvamOk && typeof MediaRecorder !== "undefined" && navigator.mediaDevices)
    return "sarvam";
  if (getRecognitionCtor()) return "browser";
  return "demo";
}

const MAX_MS = 30_000;

/**
 * Start listening. Call stop() to finish and get the transcript.
 * `demoText` is used only when no recogniser is available at all.
 */
export async function startListening(
  lang: Lang,
  opts: { demoText?: string; onInterim?: (s: string) => void; onAutoStop?: () => void } = {},
): Promise<ListenSession> {
  stopSpeaking();
  const source = await canListen();

  if (source === "sarvam") {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return {
        source,
        stop: async () => ({ text: "", source, error: "mic_blocked" }),
        cancel: () => {},
      };
    }
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(
      (m) => MediaRecorder.isTypeSupported?.(m),
    );
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((r) => (rec.onstop = () => r()));
    rec.start();
    const timer = setTimeout(() => opts.onAutoStop?.(), MAX_MS);
    const release = () => {
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
    };
    return {
      source,
      cancel: () => {
        if (rec.state !== "inactive") rec.stop();
        release();
      },
      stop: async () => {
        if (rec.state !== "inactive") rec.stop();
        await stopped;
        release();
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        if (blob.size < 2000) return { text: "", source, error: "no_speech" };
        const fd = new FormData();
        fd.append("audio", blob, "speech");
        fd.append("lang", lang);
        try {
          const res = await fetch("/api/stt", { method: "POST", body: fd });
          const j = await res.json().catch(() => ({}));
          if (res.ok) return { text: String(j.transcript ?? "").trim(), source };
          if (res.status === 503 || res.status === 429)
            setStatus({ sttSarvamOk: false, sttReason: j.reason ?? "rate_limited" });
        } catch {}
        return { text: "", source, error: "retry" };
      },
    };
  }

  if (source === "browser") {
    const Ctor = getRecognitionCtor()!;
    const r: AnyRecognition = new Ctor();
    r.lang = LOCALE[lang];
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    let finalText = "";
    let interim = "";
    let error: ListenResult["error"];
    const ended = new Promise<void>((res) => (r.onend = () => res()));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    r.onresult = (e: any) => {
      interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const txt = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += txt + " ";
        else interim += txt;
      }
      opts.onInterim?.((finalText + interim).trim());
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    r.onerror = (e: any) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") error = "mic_blocked";
      else if (e.error === "no-speech") error = "no_speech";
      else if (e.error !== "aborted") error = "retry";
    };
    try {
      r.start();
    } catch {}
    const timer = setTimeout(() => opts.onAutoStop?.(), MAX_MS);
    return {
      source,
      cancel: () => {
        clearTimeout(timer);
        try {
          r.abort();
        } catch {}
      },
      stop: async () => {
        clearTimeout(timer);
        try {
          r.stop();
        } catch {}
        await Promise.race([ended, new Promise((res) => setTimeout(res, 2500))]);
        const text = (finalText + interim).trim();
        if (text) return { text, source };
        return { text: "", source, error: error ?? "no_speech" };
      },
    };
  }

  // demo: no recogniser at all — fill in the scripted answer
  const text = opts.demoText ?? "";
  return {
    source,
    cancel: () => {},
    stop: async () => {
      opts.onInterim?.(text);
      return text ? { text, source } : { text: "", source, error: "no_speech" };
    },
  };
}
