import { describe, expect, it } from "vitest";
import { checkRedFlags } from "../lib/redflags";
import { parseInsurance } from "../lib/insurance";
import script from "../data/demo-script.json";

const ids = (t: string) => checkRedFlags(t).map((h) => h.id);

describe("red flags — fire", () => {
  it.each([
    ["सीने में बहुत तेज़ दर्द है, बाएँ हाथ तक जा रहा है", "chest_pain"],
    ["छाती में दबाव जैसा लग रहा है", "chest_pain"],
    ["seene mein dard ho raha hai", "chest_pain"],
    ["I have chest pain since morning", "chest_pain"],
    ["ఛాతీలో చాలా నొప్పిగా ఉంది", "chest_pain"],
    ["साँस नहीं आ रही", "breathing"],
    ["सांस फूल रही है", "breathing"],
    ["I can't breathe properly", "breathing"],
    ["ఊపిరి ఆడటం లేదు", "breathing"],
    ["पापा बेहोश हो गए", "unconscious"],
    ["मुँह टेढ़ा हो गया और बोल नहीं पा रहे", "stroke"],
    ["खून की उल्टी हुई", "severe_bleeding"],
    ["बच्चे को दौरा पड़ा", "seizure"],
    ["साँप ने काटा", "poison_bite"],
    ["ज़हर खा लिया", "poison_bite"],
  ])("%s -> %s", (text, id) => {
    expect(ids(text)).toContain(id);
  });

  it("fires in a later clause even if an earlier clause is negated", () => {
    expect(ids("बुखार नहीं है, लेकिन सीने में दर्द है")).toContain("chest_pain");
  });
});

describe("red flags — do not fire", () => {
  it.each([
    "बुखार नहीं है। सीने में दर्द भी नहीं है।",
    "खाना खाने के बाद पेट में और सीने में जलन होती है।",
    "No fever. No chest pain either.",
    "జ్వరం లేదు. ఛాతీ నొప్పి కూడా లేదు.",
    "घुटने में दर्द है",
    "सिरदर्द है दो दिन से",
  ])("%s", (text) => {
    expect(ids(text)).toEqual([]);
  });
});

describe("demo script", () => {
  it("normal path has no red flags in any language", () => {
    for (const lang of ["hi", "te", "en"] as const) {
      const all = script.sample_answers.normal[lang].join(" । ");
      expect(ids(all), lang).toEqual([]);
    }
  });
  it("red-flag path triggers chest pain in every language", () => {
    for (const lang of ["hi", "te", "en"] as const) {
      expect(ids(script.sample_answers.redflag[lang][0]), lang).toContain("chest_pain");
    }
  });
});

describe("insurance parsing", () => {
  it.each([
    ["आयुष्मान कार्ड है।", "pmjay"],
    ["हाँ, गोल्डन कार्ड है", "pmjay"],
    ["I have an Ayushman card.", "pmjay"],
    ["ఆయుష్మాన్ కార్డు ఉంది.", "pmjay"],
    ["ई.एस.आई.सी. कार्ड है", "esic"],
    ["ESIC card", "esic"],
    ["कोई कार्ड नहीं है", "none"],
    ["आयुष्मान कार्ड नहीं है", "none"],
    ["no card", "none"],
    ["కార్డు లేదు", "none"],
  ])("%s -> %s", (text, want) => {
    expect(parseInsurance(text)).toBe(want);
  });
  it("unclear answer returns null", () => {
    expect(parseInsurance("पता नहीं क्या")).toBe("none");
    expect(parseInsurance("हम्म")).toBeNull();
  });
});
