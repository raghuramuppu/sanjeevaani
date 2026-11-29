import { NextResponse } from "next/server";
import { addTurn, getVisit, saveVisit } from "@/lib/store";
import { anthropicKey } from "@/lib/config";
import { checkRedFlags } from "@/lib/redflags";
import { claudePrescription, claudeTriage } from "@/lib/providers/claude";
import { demoPrescription, demoTriage } from "@/lib/providers/demo";
import { overLimit } from "@/lib/ratelimit";
import { t } from "@/lib/i18n";
import { parseInsurance } from "@/lib/insurance";
import { buildRouting } from "@/lib/routing";
import { finishIntake } from "@/lib/flow";
import { notifyFamily } from "@/lib/alerts";
import { MED_TIMES, type Insurance, type Prescription, type Triage, type Visit } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_FOLLOWUPS = 3;

type Out = { visit: Visit; step: Visit["status"]; say: string; agent: "claude" | "demo"; error?: string };

// Every path that changes the visit ends here, so the visit is persisted exactly once per request.
async function reply(v: Visit, say: string, agent: "claude" | "demo", error?: string) {
  await saveVisit(v);
  return NextResponse.json({ visit: v, step: v.status, say, agent, error } satisfies Out);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const v = await getVisit(body?.visitId);
  if (!v) return NextResponse.json({ error: "visit not found" }, { status: 404 });
  const text = String(body?.text ?? "").trim().slice(0, 2000);

  switch (body?.task) {
    case "intake":
      if (!text) return NextResponse.json({ error: "no text" }, { status: 400 });
      return intake(req, v, text);
    case "insurance":
      return insurance(v, text, body?.choice);
    case "prescription_draft":
      if (!text) return NextResponse.json({ error: "no dictation" }, { status: 400 });
      return prescriptionDraft(req, v, text);
    case "prescription_send":
      if (!v.prescriptionDraft) return NextResponse.json({ error: "no draft" }, { status: 400 });
      v.prescription = v.prescriptionDraft;
      v.status = "prescribed";
      await notifyFamily("medicines", v);
      return reply(v, "", v.agentSource ?? "demo");
    default:
      return NextResponse.json({ error: "unknown task" }, { status: 400 });
  }
}

function insurance(v: Visit, text: string, choice: unknown) {
  if (v.status !== "insurance") return reply(v, "", v.agentSource ?? "demo", "not at insurance step");
  let ins: Insurance | null =
    choice === "pmjay" || choice === "esic" || choice === "none" ? choice : text ? parseInsurance(text) : null;
  addTurn(v, "patient", text || `[tapped: ${choice}]`);
  if (!ins) {
    if (v.insuranceTries < 1) {
      v.insuranceTries++;
      const say = t(v.lang, "insuranceUnclear");
      addTurn(v, "assistant", say);
      return reply(v, say, "demo");
    }
    ins = "none";
  }
  v.insurance = ins;
  v.routing = buildRouting(v.triage?.department ?? "General Medicine", ins, v.lang);
  v.status = "routed";
  const say = `${v.routing.spoken} ${t(v.lang, "waitingDoctor")}`;
  addTurn(v, "assistant", say);
  return reply(v, say, v.agentSource ?? "demo");
}

async function intake(req: Request, v: Visit, text: string) {
  if (v.status !== "intake") return reply(v, "", "demo", "intake already finished");
  addTurn(v, "patient", text);

  // 1. Rules first: any rule hit escalates immediately (no waiting on the AI).
  const allPatient = v.transcript.filter((x) => x.role === "patient").map((x) => x.text).join(" । ");
  const hits = checkRedFlags(allPatient);
  v.ruleFlags = [...new Set([...v.ruleFlags, ...hits.map((h) => h.label_en)])];
  if (hits.length) {
    const tri = demoTriage(v, hits.map((h) => h.id));
    return emergency(v, { ...tri, next_question: null, red_flags: v.ruleFlags, emergency: true }, "demo");
  }

  // 2. AI triage (Claude, or the scripted demo when no key / on failure / over the rate limit).
  const remaining = MAX_FOLLOWUPS - v.followUps;
  let tri: Triage;
  let agent: "claude" | "demo" = "demo";
  let error: string | undefined;
  if (anthropicKey() && !overLimit(req, "ai")) {
    try {
      tri = await claudeTriage(v, remaining);
      agent = "claude";
    } catch (e) {
      console.error("[agent] claude triage failed, using demo:", (e as Error).message);
      error = "claude_failed";
      tri = demoTriage(v, []);
    }
  } else {
    tri = demoTriage(v, []);
  }

  // 3. AI flag also escalates.
  if (tri.emergency || tri.red_flags.length) {
    v.ruleFlags = [...new Set([...v.ruleFlags, ...tri.red_flags])];
    return emergency(v, { ...tri, emergency: true, red_flags: v.ruleFlags }, agent);
  }

  v.agentSource = agent;
  // 4. Follow-up question (server enforces the max of 3).
  if (tri.next_question && v.followUps < MAX_FOLLOWUPS) {
    v.followUps++;
    v.triage = tri;
    addTurn(v, "assistant", tri.next_question);
    return reply(v, tri.next_question, agent, error);
  }

  // 5. Intake done. With insurance already on file (family setup / health record) we route straight away,
  //    otherwise we ask the insurance question. The family is told either way.
  const preset = !!v.insurance;
  const draftRouting = preset ? buildRouting(tri.department, v.insurance!, v.lang) : undefined;
  if (v.profileId) {
    // alert needs the routing details, so build the visit state first, then notify, then phrase the reply.
    v.triage = { ...tri, next_question: null };
    v.routing = draftRouting;
    const name = await notifyFamily("unwell", v);
    if (name) v.familyNotified = name;
  }
  const say = finishIntake(v, tri, v.familyNotified);
  addTurn(v, "assistant", say);
  return reply(v, say, agent, error);
}

async function prescriptionDraft(req: Request, v: Visit, dictation: string) {
  v.dictation = dictation;
  let rx: Prescription;
  let agent: "claude" | "demo" = "demo";
  let error: string | undefined;
  if (anthropicKey() && !overLimit(req, "ai")) {
    try {
      rx = await claudePrescription(dictation, v.lang, v.triage?.chief_complaint_en);
      agent = "claude";
    } catch (e) {
      console.error("[agent] claude prescription failed, using demo:", (e as Error).message);
      error = "claude_failed";
      rx = demoPrescription(v.lang);
    }
  } else {
    rx = demoPrescription(v.lang);
  }
  v.prescriptionDraft = sanitizeRx(rx);
  return reply(v, "", agent, error);
}

function sanitizeRx(rx: Prescription): Prescription {
  return {
    medicines: rx.medicines.slice(0, 10).map((m) => ({
      ...m,
      times: m.times.filter((x) => (MED_TIMES as string[]).includes(x)),
      days: Math.min(Math.max(Math.round(m.days) || 5, 1), 90),
    })),
    advice_patient_language: rx.advice_patient_language ?? "",
    follow_up_days: Math.min(Math.max(Math.round(rx.follow_up_days) || 0, 0), 180),
  };
}

async function emergency(v: Visit, tri: Triage, agent: "claude" | "demo") {
  v.triage = { ...tri, patient_message: t(v.lang, "emergencySpoken") };
  v.status = "emergency";
  v.agentSource = agent;
  const name = await notifyFamily("emergency", v);
  if (name) v.familyNotified = name;
  const say = name ? `${t(v.lang, "emergencySpoken")} ${t(v.lang, "familyTold", { name })}` : t(v.lang, "emergencySpoken");
  addTurn(v, "assistant", say);
  return reply(v, say, agent);
}
