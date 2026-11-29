// Pure flow helpers (no I/O) so they can be unit-tested.
import { t } from "./i18n";
import { buildRouting } from "./routing";
import type { Triage, Visit } from "./types";

/**
 * Intake is complete. If the visit already has insurance (from the family-set-up profile / health record),
 * route straight away and do not ask the patient. Otherwise ask the insurance question by voice.
 * Mutates the visit and returns the text to speak.
 */
export function finishIntake(v: Visit, tri: Triage, familyName?: string): string {
  v.triage = { ...tri, next_question: null };
  if (v.insurance) {
    v.routing = buildRouting(tri.department, v.insurance, v.lang);
    v.status = "routed";
    const parts = [tri.patient_message, t(v.lang, `cardFound_${v.insurance}`), v.routing.spoken];
    if (familyName) parts.push(t(v.lang, "familyTold", { name: familyName }));
    parts.push(t(v.lang, "waitingDoctor"));
    return parts.filter(Boolean).join(" ");
  }
  v.status = "insurance";
  return `${tri.patient_message} ${t(v.lang, "insuranceQ")}`.trim();
}

/** The doctor only sees patients who have finished describing their symptoms. */
export function visibleForDoctor(v: Visit): boolean {
  return v.status !== "intake";
}
