// Claude reasoning (server-only). Structured JSON output validated with zod.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { anthropicKey, claudeModel } from "../config";
import { DEPARTMENTS, MED_TIMES, type Lang, type Prescription, type Triage, type Visit } from "../types";

const LANG_NAME: Record<Lang, string> = {
  hi: "simple everyday Hindi in Devanagari script (Hinglish words are fine where people really use them)",
  te: "simple everyday Telugu in Telugu script",
  en: "simple, plain Indian English",
};

const TriageSchema = z.object({
  next_question: z.string().nullable(),
  chief_complaint_en: z.string(),
  symptoms: z.array(z.string()),
  duration: z.string(),
  severity: z.enum(["mild", "moderate", "severe"]),
  red_flags: z.array(z.string()),
  emergency: z.boolean(),
  department: z.enum(DEPARTMENTS as [string, ...string[]]),
  patient_message: z.string(),
});

const PrescriptionSchema = z.object({
  medicines: z.array(
    z.object({
      name: z.string(),
      form: z.enum(["tablet", "capsule", "syrup", "drops", "injection", "ointment"]),
      looks_like: z.string(),
      dose: z.string(),
      times: z.array(z.enum(MED_TIMES as [string, ...string[]])),
      days: z.number().int(),
      patient_explanation: z.string(),
    }),
  ),
  advice_patient_language: z.string(),
  follow_up_days: z.number().int(),
});

let client: Anthropic | null = null;
function getClient(): Anthropic {
  const key = anthropicKey();
  if (!key) throw new Error("ANTHROPIC_API_KEY not set");
  client ??= new Anthropic({ apiKey: key, timeout: 25_000, maxRetries: 1 });
  return client;
}

async function structured<S extends z.ZodType>(
  schema: S,
  system: string,
  user: string,
  effort: "low" | "medium",
): Promise<z.infer<S>> {
  const c = getClient();
  const base = {
    model: claudeModel(),
    max_tokens: 8000,
    system,
    messages: [{ role: "user" as const, content: user }],
    output_config: { effort, format: betaZodOutputFormat(schema) },
  };
  let res;
  try {
    // Server-side refusal fallback (routes a declined request to a suitable model).
    res = await c.beta.messages.parse({ ...base, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
  } catch (e) {
    if (!(e instanceof Anthropic.BadRequestError)) throw e;
    res = await c.beta.messages.parse(base); // model/account without fallback support
  }
  if (res.stop_reason === "refusal") throw new Error("Claude declined the request");
  if (!res.parsed_output) throw new Error(`No structured output (stop_reason=${res.stop_reason})`);
  return res.parsed_output;
}

const INTAKE_SYSTEM = `You are the voice intake assistant at a government hospital OPD in India.
Patients are elderly and often low-literacy. They speak; you reply with short sentences that will be read aloud.

Rules:
- You are NOT a doctor. Never diagnose, never name a disease as certain, never suggest medicines. A doctor decides.
- Ask at most the number of follow-up questions you are allowed (given as remaining_followups). One question at a time, under 15 words, about the most useful missing fact: duration, severity, fever, chest pain, breathing trouble, bleeding, fainting, or anything specific to the complaint.
- If remaining_followups is 0, or you already have enough, set next_question to null.
- Red flags (chest pain/pressure, breathing difficulty, fainting, stroke signs, severe bleeding, seizure, poisoning/snake bite, severe pain in pregnancy, very sick child, high fever with confusion or stiff neck): list them in red_flags and set emergency=true. When in doubt about an emergency, escalate.
- department: the best OPD for the complaint. chief_complaint_en, symptoms and duration in short English for the doctor.
- next_question and patient_message must be in the patient's language: {LANG}.
- patient_message: if next_question is set, make it exactly the same text as next_question. If done, one short warm sentence saying thank you and that the doctor will decide (no diagnosis).`;

export async function claudeTriage(v: Visit, remaining: number): Promise<Triage> {
  const transcript = v.transcript.map((t) => `${t.role === "patient" ? "PATIENT" : "ASSISTANT"}: ${t.text}`).join("\n");
  const user = JSON.stringify({ patient_language: v.lang, remaining_followups: remaining, transcript });
  const out = await structured(TriageSchema, INTAKE_SYSTEM.replace("{LANG}", LANG_NAME[v.lang]), user, "low");
  return out as Triage;
}

const RX_SYSTEM = `You turn a doctor's spoken prescription (English, possibly with Hindi words, from speech-to-text) into structured JSON for a patient medicine explainer.
The patient is elderly and may not read. They identify medicines by how they LOOK and WHEN to take them, not by name.

Rules:
- One entry per medicine the doctor said. Keep the doctor's drug name and strength in "name". Do not add medicines, change doses, or give medical advice the doctor did not give.
- looks_like: the doctor's description of the appearance (e.g. "small white round tablet"), written in the patient's language. If the doctor did not describe it, describe only the form (e.g. "गोली" / "tablet") — never invent a colour or shape.
- times: only from the allowed values. Map "once daily in the morning" to the most natural slot; "twice daily" to after breakfast + after dinner; "thrice daily" to after breakfast + after lunch + after dinner; "at night" to at bedtime, unless the doctor said otherwise.
- days: number of days (default 5 if not said). dose: e.g. "1", "½", "2 चम्मच".
- patient_explanation: one or two short sentences in the patient's language: look + how many + when + how many days. Simple everyday words.
- advice_patient_language: any non-medicine advice the doctor gave (diet, rest, warning signs), in the patient's language; empty string if none.
- follow_up_days: from the doctor's words; 0 if not said.
- Patient language: {LANG}.`;

export async function claudePrescription(dictation: string, lang: Lang, chiefComplaint?: string): Promise<Prescription> {
  const user = JSON.stringify({ patient_language: lang, chief_complaint: chiefComplaint ?? "", doctor_dictation: dictation });
  const out = await structured(PrescriptionSchema, RX_SYSTEM.replace("{LANG}", LANG_NAME[lang]), user, "medium");
  return out as Prescription;
}
