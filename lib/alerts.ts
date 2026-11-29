// Family alerts: pure builders + a helper that appends to a profile. Delivery here is in-app (the family screen);
// WhatsApp/SMS delivery is on the roadmap.
import { t, TIME_LABEL } from "./i18n";
import { getProfile, newId, saveProfile } from "./store";
import type { Alert, AlertKind, Profile, Visit } from "./types";

export function buildAlert(kind: AlertKind, v: Visit, p: Profile): Alert {
  const lang = p.lang;
  const who = p.name.split(" ")[0];
  const base = { id: newId(), at: Date.now(), kind, visitId: v.id };

  if (kind === "emergency") {
    const flags = (v.ruleFlags.length ? v.ruleFlags : (v.triage?.red_flags ?? [])).join(", ") || "danger signs";
    return { ...base, level: "urgent", title: t(lang, "al_emerg_t", { who }), body: t(lang, "al_emerg_b", { flags }) };
  }
  if (kind === "medicines") {
    const meds = (v.prescription?.medicines ?? [])
      .map((m) => `${m.looks_like} (${m.times.map((x) => TIME_LABEL[lang][x]).join(", ")}, ${m.days}d)`)
      .join("; ");
    return { ...base, level: "info", title: t(lang, "al_rx_t", { who }), body: t(lang, "al_rx_b", { meds }) };
  }
  return {
    ...base,
    level: "info",
    title: t(lang, "al_unwell_t", { who }),
    body: t(lang, "al_unwell_b", {
      complaint: v.triage?.chief_complaint_en ?? "",
      duration: v.triage?.duration ?? "",
      hospital: v.routing?.hospital ?? "",
      room: v.routing?.room ?? "",
    }),
  };
}

/** Adds an alert to the profile of the visit's patient. No-op without a profile. Returns the first family member's name. */
export async function notifyFamily(kind: AlertKind, v: Visit): Promise<string | undefined> {
  const p = await getProfile(v.profileId);
  if (!p) return undefined;
  p.alerts = [...p.alerts, buildAlert(kind, v, p)].slice(-30);
  await saveProfile(p);
  return p.family[0]?.name;
}
