export type Lang = "hi" | "te" | "en";
export const LANGS: Lang[] = ["hi", "te", "en"];
export const LOCALE: Record<Lang, string> = { hi: "hi-IN", te: "te-IN", en: "en-IN" };

export type Department =
  | "General Medicine"
  | "Cardiology"
  | "Orthopaedics"
  | "Gynaecology"
  | "Paediatrics"
  | "ENT"
  | "Dermatology"
  | "Ophthalmology";

export const DEPARTMENTS: Department[] = [
  "General Medicine",
  "Cardiology",
  "Orthopaedics",
  "Gynaecology",
  "Paediatrics",
  "ENT",
  "Dermatology",
  "Ophthalmology",
];

export interface Triage {
  next_question: string | null;
  chief_complaint_en: string;
  symptoms: string[];
  duration: string;
  severity: "mild" | "moderate" | "severe";
  red_flags: string[];
  emergency: boolean;
  department: Department;
  patient_message: string;
}

export type MedTime =
  | "before breakfast"
  | "after breakfast"
  | "before lunch"
  | "after lunch"
  | "before dinner"
  | "after dinner"
  | "at bedtime";

export const MED_TIMES: MedTime[] = [
  "before breakfast",
  "after breakfast",
  "before lunch",
  "after lunch",
  "before dinner",
  "after dinner",
  "at bedtime",
];

export interface Medicine {
  name: string;
  form: "tablet" | "capsule" | "syrup" | "drops" | "injection" | "ointment";
  looks_like: string;
  dose: string;
  times: MedTime[];
  days: number;
  patient_explanation: string;
}

export interface Prescription {
  medicines: Medicine[];
  advice_patient_language: string;
  follow_up_days: number;
}

export type Insurance = "pmjay" | "esic" | "none";

export interface Routing {
  hospital: string;
  department: string;
  room: string;
  floor: string;
  documents: string[];
  cost: string;
  spoken: string;
}

export interface Turn {
  role: "assistant" | "patient";
  text: string;
  at: number;
}

export type VisitStatus = "intake" | "emergency" | "insurance" | "routed" | "prescribed";

export type AlertKind = "unwell" | "emergency" | "medicines";

export interface Alert {
  id: string;
  at: number;
  level: "info" | "urgent";
  kind: AlertKind;
  visitId: string;
  title: string;
  body: string;
}

export interface FamilyMember {
  name: string;
  mobile: string;
  relation: string;
}

export interface Profile {
  id: string;
  createdAt: number;
  name: string;
  age: number;
  mobile: string;
  lang: Lang;
  insurance: Insurance;
  insuranceSource: "health_record" | "family";
  cardMasked?: string;
  family: FamilyMember[];
  alerts: Alert[];
}

export interface Visit {
  id: string;
  profileId?: string;
  patientName?: string;
  patientAge?: number;
  insuranceSource?: "health_record" | "family";
  familyNotified?: string;
  createdAt: number;
  lang: Lang;
  status: VisitStatus;
  transcript: Turn[];
  followUps: number;
  triage?: Triage;
  ruleFlags: string[];
  insurance?: Insurance;
  insuranceTries: number;
  routing?: Routing;
  dictation?: string;
  prescriptionDraft?: Prescription;
  prescription?: Prescription;
  agentSource?: "claude" | "demo";
}

export interface Health {
  ok: true;
  stt: "sarvam" | "browser";
  tts: "sarvam" | "browser";
  agent: "claude" | "demo";
  demoMode: "auto" | "on" | "off";
}
