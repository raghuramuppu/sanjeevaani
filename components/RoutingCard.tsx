"use client";
import { t } from "@/lib/i18n";
import type { Insurance, Lang, Routing } from "@/lib/types";

export default function RoutingCard({
  lang,
  routing,
  insurance,
  fromRecord,
  onRepeat,
}: {
  lang: Lang;
  routing: Routing;
  insurance?: Insurance;
  fromRecord?: boolean;
  onRepeat: () => void;
}) {
  return (
    <section className="w-full rounded-3xl border-4 border-green-700 bg-green-50 p-5 text-left shadow-lg">
      {fromRecord && insurance && (
        <div className="mb-3 rounded-xl bg-white px-3 py-2 text-lg font-semibold text-green-800">
          ✓ {t(lang, `ins_${insurance}`)} · {t(lang, "recordTag")}
        </div>
      )}
      <div className="text-lg text-gray-600">🏥 {t(lang, "goTo")}</div>
      <div className="text-3xl font-bold">{routing.hospital}</div>
      <div className="mt-1 text-sm text-gray-500">demo data</div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="col-span-2 rounded-xl bg-white p-3">
          <div className="text-base text-gray-600">{t(lang, "department")}</div>
          <div className="text-2xl font-bold">{routing.department}</div>
        </div>
        <div className="rounded-xl bg-white p-3">
          <div className="text-base text-gray-600">🚪 {t(lang, "room")}</div>
          <div className="text-5xl font-extrabold">{routing.room}</div>
        </div>
        <div className="rounded-xl bg-white p-3">
          <div className="text-base text-gray-600">🪜 {t(lang, "floor")}</div>
          <div className="text-2xl font-bold">{routing.floor}</div>
        </div>
      </div>

      <div className="mt-4">
        <div className="text-lg text-gray-600">📄 {t(lang, "bring")}</div>
        <ul className="mt-1 space-y-1 text-2xl">
          {routing.documents.map((d) => (
            <li key={d}>✔ {d}</li>
          ))}
        </ul>
      </div>

      <div className="mt-4 rounded-xl bg-white p-3">
        <div className="text-lg text-gray-600">₹ {t(lang, "cost")}</div>
        <div className="text-2xl font-semibold">{routing.cost}</div>
      </div>

      <button type="button" onClick={onRepeat} className="mt-4 w-full rounded-xl bg-blue-700 py-4 text-2xl font-bold text-white">
        🔊 {t(lang, "listenAgain")}
      </button>
    </section>
  );
}
