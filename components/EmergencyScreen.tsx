"use client";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

export default function EmergencyScreen({
  lang,
  notified,
  onRepeat,
  onRestart,
}: {
  lang: Lang;
  notified?: string;
  onRepeat: () => void;
  onRestart: () => void;
}) {
  return (
    <main
      role="alert"
      className="flex min-h-screen flex-col items-center justify-center gap-8 bg-red-700 px-4 py-8 text-center text-white"
    >
      <div className="text-8xl" aria-hidden>
        🚨
      </div>
      <h1 className="text-5xl font-extrabold leading-tight">{t(lang, "emergencyTitle")}</h1>
      <p className="max-w-xl text-2xl">{t(lang, "emergencySpoken")}</p>
      <a
        href="tel:108"
        className="w-full max-w-md rounded-3xl bg-white py-8 text-5xl font-extrabold text-red-700 shadow-2xl ring-8 ring-red-300"
      >
        📞 {t(lang, "callNow")}
      </a>
      {notified && (
        <p className="rounded-full bg-red-900 px-4 py-2 text-xl font-semibold">👨 {t(lang, "familyChip", { name: notified })}</p>
      )}
      <div className="flex gap-3">
        <button type="button" onClick={onRepeat} className="rounded-xl bg-red-900 px-5 py-3 text-xl">
          🔊 {t(lang, "listenAgain")}
        </button>
        <button type="button" onClick={onRestart} className="rounded-xl bg-red-900 px-5 py-3 text-xl">
          {t(lang, "restart")}
        </button>
      </div>
    </main>
  );
}
