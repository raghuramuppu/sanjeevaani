"use client";
import { useEffect, useState } from "react";
import DemoBadge from "./DemoBadge";
import RxPanel from "./RxPanel";
import { visibleForDoctor } from "@/lib/flow";
import type { Visit } from "@/lib/types";

const LANG_EN = { hi: "Hindi", te: "Telugu", en: "English" } as const;
const INS_EN = { pmjay: "Ayushman Bharat PM-JAY", esic: "ESIC", none: "None" } as const;
const STATUS_STYLE: Record<Visit["status"], string> = {
  emergency: "bg-red-600 text-white",
  intake: "bg-gray-200",
  insurance: "bg-gray-200",
  routed: "bg-blue-600 text-white",
  prescribed: "bg-green-700 text-white",
};

function ago(ts: number) {
  const s = Math.round((Date.now() - ts) / 1000);
  return s < 60 ? `${s}s ago` : `${Math.round(s / 60)} min ago`;
}

export default function DoctorApp() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [describing, setDescribing] = useState(0);
  const [selId, setSelId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch("/api/visit", { cache: "no-store" });
        if (r.ok && alive) {
          // A patient appears here only once she has finished describing her symptoms.
          const all: Visit[] = await r.json();
          setVisits(all.filter(visibleForDoctor));
          setDescribing(all.filter((v) => !visibleForDoctor(v)).length);
        }
      } catch {}
    };
    load();
    const id = setInterval(load, 3000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const sel = visits.find((v) => v.id === selId) ?? visits[0];

  return (
    <main className="mx-auto max-w-6xl px-4 py-4" style={{ fontSize: 18 }}>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">SanjeeVaani · OPD doctor screen</h1>
        <DemoBadge />
      </header>

      {describing > 0 && (
        <p className="mb-3 rounded-lg bg-amber-50 p-3 text-amber-900">
          🎤 {describing} patient{describing > 1 ? "s are" : " is"} describing symptoms. They will appear here when finished.
        </p>
      )}

      {visits.length === 0 ? (
        <p className="rounded-lg bg-gray-100 p-6 text-center text-gray-600">
          No patients waiting. Patients appear here after they finish describing their symptoms (<a className="underline" href="/" target="_blank">patient screen</a>).
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-[260px_1fr]">
          <aside className="space-y-2">
            {visits.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelId(v.id)}
                className={`w-full rounded-lg border p-3 text-left ${sel?.id === v.id ? "border-blue-600 ring-2 ring-blue-300" : "border-gray-300"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm">#{v.id}</span>
                  <span className={`rounded px-2 py-0.5 text-xs font-bold uppercase ${STATUS_STYLE[v.status]}`}>{v.status}</span>
                </div>
                {v.patientName && (
                  <div className="truncate font-bold">
                    {v.patientName}, {v.patientAge}
                  </div>
                )}
                <div className="truncate font-medium">{v.triage?.chief_complaint_en ?? "Intake in progress…"}</div>
                <div className="text-sm text-gray-500">
                  {LANG_EN[v.lang]} · {ago(v.createdAt)}
                </div>
              </button>
            ))}
          </aside>

          {sel && (
            <section className="space-y-4">
              {sel.status === "emergency" && (
                <div className="rounded-lg bg-red-600 p-4 text-white">
                  <div className="text-xl font-bold">🚨 RED FLAG — patient told to call 108</div>
                  <div>{sel.ruleFlags.join(", ") || sel.triage?.red_flags.join(", ")}</div>
                </div>
              )}

              <div className="rounded-lg border border-gray-300 p-4">
                <h2 className="mb-2 text-lg font-bold">
                  Triage summary <span className="text-sm font-normal text-gray-500">(AI-assisted intake — not a diagnosis)</span>
                </h2>
                {sel.triage ? (
                  <dl className="grid grid-cols-[150px_1fr] gap-x-3 gap-y-1">
                    <dt className="text-gray-500">Chief complaint</dt>
                    <dd className="font-semibold">{sel.triage.chief_complaint_en}</dd>
                    <dt className="text-gray-500">Symptoms</dt>
                    <dd>{sel.triage.symptoms.join(", ") || "—"}</dd>
                    <dt className="text-gray-500">Duration</dt>
                    <dd>{sel.triage.duration}</dd>
                    <dt className="text-gray-500">Severity</dt>
                    <dd className={sel.triage.severity === "severe" ? "font-bold text-red-700" : ""}>{sel.triage.severity}</dd>
                    <dt className="text-gray-500">Red flags</dt>
                    <dd className={sel.ruleFlags.length ? "font-bold text-red-700" : ""}>{sel.ruleFlags.join(", ") || "None found"}</dd>
                    <dt className="text-gray-500">Department</dt>
                    <dd>{sel.triage.department}</dd>
                    {sel.patientName && (
                      <>
                        <dt className="text-gray-500">Patient</dt>
                        <dd className="font-semibold">
                          {sel.patientName}, {sel.patientAge}
                        </dd>
                      </>
                    )}
                    <dt className="text-gray-500">Insurance</dt>
                    <dd>
                      {sel.insurance ? INS_EN[sel.insurance] : "—"}
                      {sel.insuranceSource === "health_record" ? " (from health record, set up by family)" : ""}
                    </dd>
                    {sel.routing && (
                      <>
                        <dt className="text-gray-500">Routed to</dt>
                        <dd>
                          {sel.routing.hospital}, room {sel.routing.room}
                        </dd>
                      </>
                    )}
                    <dt className="text-gray-500">Language</dt>
                    <dd>
                      {LANG_EN[sel.lang]} · source: {sel.agentSource ?? "—"}
                    </dd>
                  </dl>
                ) : (
                  <p className="text-gray-500">Waiting for the patient to describe the problem…</p>
                )}
              </div>

              {sel.status !== "emergency" && <RxPanel visit={sel} />}

              <div className="rounded-lg border border-gray-300 p-4">
                <h2 className="mb-2 text-lg font-bold">
                  Original transcript <span className="text-sm font-normal text-gray-500">({LANG_EN[sel.lang]})</span>
                </h2>
                <ol className="space-y-1">
                  {sel.transcript.map((turn, i) => (
                    <li key={i} className={turn.role === "patient" ? "font-medium" : "text-gray-500"}>
                      <span className="mr-2 inline-block w-16 text-xs uppercase">{turn.role === "patient" ? "Patient" : "Assistant"}</span>
                      {turn.text}
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
