"use client";
import { TIME_CLOCK, TIME_LABEL, t } from "@/lib/i18n";
import type { Lang, MedTime, Medicine, Prescription } from "@/lib/types";

const FORM_ICON: Record<Medicine["form"], string> = {
  tablet: "💊",
  capsule: "💊",
  syrup: "🧴",
  drops: "💧",
  injection: "💉",
  ointment: "🩹",
};

export function spokenRx(rx: Prescription, lang: Lang): string {
  const parts = [t(lang, "medsIntro"), ...rx.medicines.map((m) => m.patient_explanation)];
  if (rx.advice_patient_language) parts.push(rx.advice_patient_language);
  if (rx.follow_up_days > 0) parts.push(t(lang, "followUp", { n: rx.follow_up_days }));
  return parts.filter(Boolean).join(" ");
}

export default function MedicineExplainer({ rx, lang, onRepeat }: { rx: Prescription; lang: Lang; onRepeat: () => void }) {
  // Reminder schedule: one row per time slot, sorted through the day.
  const slots = new Map<MedTime, Medicine[]>();
  for (const m of rx.medicines) for (const x of m.times) slots.set(x, [...(slots.get(x) ?? []), m]);
  const schedule = [...slots.entries()].sort((a, b) => TIME_CLOCK[a[0]].order - TIME_CLOCK[b[0]].order);

  return (
    <section className="w-full space-y-5 text-left">
      <h1 className="text-center text-4xl font-bold">{t(lang, "medsTitle")}</h1>

      {rx.medicines.map((m, i) => (
        <article key={i} className="rounded-3xl border-4 border-blue-700 bg-blue-50 p-5 shadow">
          <div className="flex items-center gap-3">
            <div className="shrink-0 text-5xl" aria-hidden>
              {FORM_ICON[m.form] ?? "💊"}
            </div>
            <div className="text-3xl font-bold leading-tight">{m.looks_like}</div>
          </div>
          <div className="mt-2 text-2xl leading-snug">{m.patient_explanation}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {m.times.map((x) => (
              <span key={x} className="rounded-full bg-white px-3 py-1 text-xl font-semibold">
                {TIME_CLOCK[x].icon} {TIME_LABEL[lang][x]}
              </span>
            ))}
            <span className="rounded-full bg-white px-3 py-1 text-xl font-semibold">📅 {t(lang, "days", { n: m.days })}</span>
          </div>
          <div className="mt-2 text-base text-gray-500">{m.name}</div>
        </article>
      ))}

      <div className="rounded-3xl border-4 border-amber-500 bg-amber-50 p-5">
        <h2 className="mb-3 text-3xl font-bold">⏰ {t(lang, "reminders")}</h2>
        <ol className="space-y-3">
          {schedule.map(([slot, meds]) => (
            <li key={slot} className="rounded-xl bg-white p-3">
              <div className="flex items-center gap-3">
                <span className="text-4xl" aria-hidden>
                  {TIME_CLOCK[slot].icon}
                </span>
                <span className="text-3xl font-extrabold">{TIME_CLOCK[slot].clock}</span>
                <span className="text-2xl font-bold leading-tight">{TIME_LABEL[lang][slot]}</span>
              </div>
              <div className="mt-1 space-y-1">
                {meds.map((m, i) => (
                  <div key={i} className="text-xl leading-snug">
                    {FORM_ICON[m.form]} {m.dose} · {m.looks_like}
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </div>

      {rx.advice_patient_language && <p className="rounded-xl bg-gray-100 p-4 text-2xl">{rx.advice_patient_language}</p>}
      {rx.follow_up_days > 0 && <p className="text-center text-2xl font-semibold">{t(lang, "followUp", { n: rx.follow_up_days })}</p>}

      <button type="button" onClick={onRepeat} className="w-full rounded-2xl bg-blue-700 py-5 text-3xl font-bold text-white">
        🔊 {t(lang, "listenAgain")}
      </button>
      <p className="text-center text-lg text-gray-600">{t(lang, "notDiagnosis")}</p>
    </section>
  );
}
