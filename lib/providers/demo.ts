// Scripted "AI" used when ANTHROPIC_API_KEY is not set. Walks the full flow deterministically.
import script from "../../data/demo-script.json";
import { mentions } from "../textmatch";
import type { Department, Lang, Prescription, Triage, Visit } from "../types";

const NUM: Record<string, number> = {
  एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, छः: 6, सात: 7, आठ: 8, दस: 10,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10,
  ఒక: 1, ఒకటి: 1, రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5, ఆరు: 6, ఏడు: 7, పది: 10,
};
const UNIT: [RegExp, string][] = [
  [/(दिन|din|day|రోజు)/i, "day"],
  [/(हफ्त|हफ़्त|week|వారం|వారాల)/i, "week"],
  [/(महीन|month|నెల)/i, "month"],
  [/(साल|year|సంవత్సర)/i, "year"],
];

export function parseDuration(text: string): string {
  const unit = UNIT.find(([re]) => re.test(text))?.[1];
  if (!unit) return text.trim().slice(0, 60) || "not stated";
  const digit = text.match(/\d+/)?.[0];
  let n = digit ? Number(digit) : undefined;
  if (n === undefined) {
    for (const [w, v] of Object.entries(NUM)) if (text.toLowerCase().includes(w)) n = v;
  }
  if (n === undefined) return `some ${unit}s`;
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

function patientText(v: Visit) {
  return v.transcript.filter((t) => t.role === "patient").map((t) => t.text);
}

export function demoTriage(v: Visit, ruleFlags: string[]): Triage {
  const answers = patientText(v);
  const all = answers.join(" । ");
  const lang = v.lang;
  const symptoms = script.symptom_keywords.filter((k) => k.terms.length && mentions(all, k.terms));
  let department: Department = "General Medicine";
  const specific = symptoms.find((s) => s.dept !== "General Medicine");
  if (ruleFlags.includes("chest_pain")) department = "Cardiology";
  else if (specific) department = specific.dept as Department;

  const severity = mentions(all, script.severity_terms.severe)
    ? "severe"
    : mentions(all, script.severity_terms.mild)
      ? "mild"
      : "moderate";

  const qIndex = v.followUps; // questions already asked
  const next = qIndex < 3 && ruleFlags.length === 0 ? script.questions[lang][qIndex] : null;
  const chief = symptoms[0]?.en ?? (answers[0] ? `Patient reports: "${answers[0].slice(0, 80)}"` : "Not stated");

  return {
    next_question: next,
    chief_complaint_en: ruleFlags.includes("chest_pain") ? "Chest pain" : chief,
    symptoms: symptoms.map((s) => s.en),
    duration: answers[1] ? parseDuration(answers[1]) : "not stated",
    severity: ruleFlags.length ? "severe" : severity,
    red_flags: [],
    emergency: false,
    department,
    patient_message: next ?? script.closing[lang],
  };
}

export function demoPrescription(lang: Lang): Prescription {
  return structuredClone(script.prescription.rx[lang]) as Prescription;
}

export const DEMO_DICTATION = script.prescription.dictation_example;
