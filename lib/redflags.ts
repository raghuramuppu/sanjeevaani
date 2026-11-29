import rules from "../data/red-flags.json";
import { allGroups, clauses, isNegated, normalize } from "./textmatch";

export interface RedFlagHit {
  id: string;
  label_en: string;
}

/**
 * Rule-based red-flag check on what the patient said.
 * Rules only escalate. A negated clause ("सीने में दर्द नहीं है") does not fire a group rule,
 * but explicit danger phrases ("साँस नहीं आ रही") always fire even though they contain "नहीं".
 */
export function checkRedFlags(text: string): RedFlagHit[] {
  const whole = normalize(text);
  const cl = clauses(text);
  const hits: RedFlagHit[] = [];
  for (const f of rules.flags) {
    const phraseHit = f.phrases.some((p) => whole.includes(normalize(p)));
    const groupHit = cl.some((c) => !isNegated(c) && allGroups(c, f.groups));
    if (phraseHit || groupHit) hits.push({ id: f.id, label_en: f.label_en });
  }
  return hits;
}
