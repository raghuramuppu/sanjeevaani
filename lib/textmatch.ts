// Negation-aware keyword matching for Hindi / Hinglish / Telugu / English.
import rules from "../data/red-flags.json";

export function normalize(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/़/g, "") // nukta: ज़ -> ज
    .replace(/ँ/g, "ं") // chandrabindu -> anusvara: साँस -> सांस
    .replace(/[’']/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const NEG = new Set(rules.negations.map(normalize));
const BREAKS = rules.clause_breaks.map(normalize);

/** Split into clauses on punctuation and contrast words ("लेकिन", "but", ...). */
export function clauses(text: string): string[] {
  let s = normalize(text);
  for (const b of BREAKS) s = s.split(` ${b} `).join(" | ");
  return s
    .split(/[.,!?;|।\n]+/)
    .map((c) => c.trim())
    .filter(Boolean);
}

export function isNegated(clause: string): boolean {
  return clause
    .split(/[\s-]+/)
    .map((w) => w.replace(/[^\p{L}\p{M}']/gu, ""))
    .some((w) => NEG.has(w));
}

const has = (hay: string, term: string) => {
  const t = normalize(term);
  return t.length > 0 && hay.includes(t);
};

/** True if any term appears in a non-negated clause. */
export function mentions(text: string, terms: string[]): boolean {
  return clauses(text).some((c) => !isNegated(c) && terms.some((t) => has(c, t)));
}

/** Plain substring match on the whole text (also tries with spaces/dots removed, for acronyms). */
export function containsAny(text: string, terms: string[]): boolean {
  const n = normalize(text);
  const squashed = n.replace(/[\s.]/g, "");
  return terms.some((t) => has(n, t) || has(squashed, normalize(t).replace(/[\s.]/g, "")));
}

/** Every group has at least one term present in this clause. */
export function allGroups(clause: string, groups: string[][]): boolean {
  return groups.length > 0 && groups.every((g) => g.some((t) => has(clause, t)));
}
