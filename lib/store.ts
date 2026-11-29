// In-memory visit store shared by patient and doctor screens (single container, no DB).
import type { Lang, Visit } from "./types";

const g = globalThis as unknown as { __visits?: Map<string, Visit> };
const visits: Map<string, Visit> = (g.__visits ??= new Map());
const MAX = 200;

export function createVisit(lang: Lang): Visit {
  const id = crypto.randomUUID().slice(0, 8);
  const v: Visit = {
    id,
    createdAt: Date.now(),
    lang,
    status: "intake",
    transcript: [],
    followUps: 0,
    ruleFlags: [],
    insuranceTries: 0,
  };
  visits.set(id, v);
  if (visits.size > MAX) visits.delete(visits.keys().next().value!);
  return v;
}

export function getVisit(id: string | null | undefined): Visit | undefined {
  return id ? visits.get(id) : undefined;
}

export function listVisits(): Visit[] {
  return [...visits.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
}

export function addTurn(v: Visit, role: "assistant" | "patient", text: string) {
  v.transcript.push({ role, text, at: Date.now() });
}
