import records from "../data/health-records.json";
import type { Insurance } from "./types";

export interface HealthRecord {
  name: string;
  age: number;
  insurance: Insurance;
  scheme: string;
  status: string;
  cardMasked: string;
}

/** Keep the last 10 digits (drops +91, spaces, dashes). Returns null if fewer than 10 digits. */
export function normalizeMobile(input: string): string | null {
  const d = String(input ?? "").replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : null;
}

/** DEMO lookup of a person's health record by mobile number. */
export function lookupRecord(mobile: string): HealthRecord | null {
  const m = normalizeMobile(mobile);
  if (!m) return null;
  return ((records.records as Record<string, HealthRecord>)[m] ?? null) as HealthRecord | null;
}
