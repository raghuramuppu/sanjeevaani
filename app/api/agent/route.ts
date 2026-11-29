import { NextResponse } from "next/server";
import { addTurn, getVisit } from "@/lib/store";
import { anthropicKey } from "@/lib/config";
import { checkRedFlags } from "@/lib/redflags";
import { claudeTriage } from "@/lib/providers/claude";
import { demoTriage } from "@/lib/providers/demo";
import { overLimit } from "@/lib/ratelimit";
import { t } from "@/lib/i18n";
import type { Triage, Visit } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_FOLLOWUPS = 3;

type Out = { visit: Visit; step: Visit["status"]; say: string; agent: "claude" | "demo"; error?: string };

function reply(v: Visit, say: string, agent: "claude" | "demo", error?: string) {
  return NextResponse.json({ visit: v, step: v.status, say, agent, error } satisfies Out);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const v = getVisit(body?.visitId);
  if (!v) return NextResponse.json({ error: "visit not found" }, { status: 404 });
  const text = String(body?.text ?? "").trim().slice(0, 2000);

  switch (body?.task) {
    case "intake":
      if (!text) return NextResponse.json({ error: "no text" }, { status: 400 });
      return intake(req, v, text);
    default:
      return NextResponse.json({ error: "unknown task" }, { status: 400 });
  }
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

  // 5. Intake done -> insurance question.
  v.triage = { ...tri, next_question: null };
  v.status = "insurance";
  const say = `${tri.patient_message} ${t(v.lang, "insuranceQ")}`.trim();
  addTurn(v, "assistant", say);
  return reply(v, say, agent, error);
}

function emergency(v: Visit, tri: Triage, agent: "claude" | "demo") {
  v.triage = { ...tri, patient_message: t(v.lang, "emergencySpoken") };
  v.status = "emergency";
  v.agentSource = agent;
  const say = t(v.lang, "emergencySpoken");
  addTurn(v, "assistant", say);
  return reply(v, say, agent);
}
