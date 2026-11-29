import { describe, expect, it } from "vitest";
import { lookupRecord, normalizeMobile } from "../lib/records";
import { finishIntake, visibleForDoctor } from "../lib/flow";
import { buildAlert } from "../lib/alerts";
import type { Profile, Triage, Visit } from "../lib/types";

const tri: Triage = {
  next_question: null,
  chief_complaint_en: "Burning in chest / upper stomach",
  symptoms: ["burning"],
  duration: "4 days",
  severity: "moderate",
  red_flags: [],
  emergency: false,
  department: "General Medicine",
  patient_message: "धन्यवाद।",
};

const visit = (over: Partial<Visit> = {}): Visit => ({
  id: "abcd1234",
  createdAt: 1,
  lang: "hi",
  status: "intake",
  transcript: [],
  followUps: 3,
  ruleFlags: [],
  insuranceTries: 0,
  ...over,
});

const profile: Profile = {
  id: "p1234567",
  createdAt: 1,
  name: "Savitri Devi",
  age: 64,
  mobile: "9876500001",
  lang: "hi",
  insurance: "pmjay",
  insuranceSource: "health_record",
  cardMasked: "XXXX-XXXX-4521",
  family: [{ name: "Ramesh", mobile: "9812345678", relation: "son" }],
  alerts: [],
};

describe("health record lookup (demo)", () => {
  it("finds Savitri by mobile, with or without +91 and spaces", () => {
    expect(lookupRecord("9876500001")?.insurance).toBe("pmjay");
    expect(lookupRecord("+91 98765-00001")?.name).toBe("Savitri Devi");
  });
  it("returns null for an unknown or short number", () => {
    expect(lookupRecord("9000000000")).toBeNull();
    expect(lookupRecord("12345")).toBeNull();
  });
  it("normalizes to the last 10 digits", () => {
    expect(normalizeMobile("+91 98765 00001")).toBe("9876500001");
    expect(normalizeMobile("abc")).toBeNull();
  });
});

describe("intake finish: insurance on file", () => {
  it("skips the insurance question and routes straight away", () => {
    const v = visit({ insurance: "pmjay", insuranceSource: "health_record" });
    const say = finishIntake(v, tri, "Ramesh");
    expect(v.status).toBe("routed");
    expect(v.routing?.room).toBe("12");
    expect(say).toContain("आयुष्मान कार्ड रिकॉर्ड में है");
    expect(say).toContain("Ramesh जी को बता दिया");
    expect(say).not.toContain("क्या आपके पास आयुष्मान कार्ड है");
  });
  it("uses the ESIC hospital when the record says ESIC", () => {
    const v = visit({ insurance: "esic" });
    finishIntake(v, tri);
    expect(v.routing?.hospital).toContain("ESIC");
  });
  it("still asks the insurance question when nothing is on file", () => {
    const v = visit();
    const say = finishIntake(v, tri);
    expect(v.status).toBe("insurance");
    expect(v.routing).toBeUndefined();
    expect(say).toContain("आयुष्मान कार्ड है");
  });
});

describe("family alerts", () => {
  it("unwell alert names her, the complaint, duration and room", () => {
    const v = visit({ triage: tri, routing: { hospital: "जन सेवा ज़िला अस्पताल", room: "12" } as Visit["routing"] });
    const a = buildAlert("unwell", v, profile);
    expect(a.level).toBe("info");
    expect(a.title).toContain("Savitri");
    expect(a.body).toContain("4 days");
    expect(a.body).toContain("12");
  });
  it("emergency alert is urgent and lists the red flag", () => {
    const v = visit({ ruleFlags: ["Chest pain / pressure"] });
    const a = buildAlert("emergency", v, profile);
    expect(a.level).toBe("urgent");
    expect(a.body).toContain("Chest pain");
    expect(a.body).toContain("108");
  });
  it("medicines alert describes each medicine by look", () => {
    const v = visit({
      prescription: {
        medicines: [
          { name: "X", form: "tablet", looks_like: "छोटी पीली गोली", dose: "1", times: ["before breakfast"], days: 14, patient_explanation: "" },
        ],
        advice_patient_language: "",
        follow_up_days: 14,
      },
    });
    const a = buildAlert("medicines", v, profile);
    expect(a.body).toContain("छोटी पीली गोली");
    expect(a.body).toContain("14");
  });
  it("English family language produces English text", () => {
    const a = buildAlert("emergency", visit({ ruleFlags: ["Chest pain"] }), { ...profile, lang: "en" });
    expect(a.title).toContain("Urgent");
  });
});

describe("doctor visibility", () => {
  it("hides patients who are still describing symptoms", () => {
    expect(visibleForDoctor(visit({ status: "intake" }))).toBe(false);
  });
  it("shows patients once intake is finished", () => {
    for (const status of ["insurance", "routed", "emergency", "prescribed"] as const) {
      expect(visibleForDoctor(visit({ status }))).toBe(true);
    }
  });
});
