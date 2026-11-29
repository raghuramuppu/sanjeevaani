import type { Insurance } from "./types";
import { containsAny, mentions } from "./textmatch";

const PMJAY = ["आयुष्मान", "आयुष्मान भारत", "ayushman", "aayushman", "pm-jay", "pmjay", "pm jay", "पीएम जय", "पीएमजय", "गोल्डन कार्ड", "golden card", "ఆయుష్మాన్", "ఆరోగ్యశ్రీ"];
const ESIC = ["esic", "esi", "ईएसआईसी", "ईएसआई", "इएसआईसी", "ई एस आई", "ఈఎస్ఐసి", "ఈఎస్ఐ", "ఇఎస్ఐ"];
const NONE = ["नहीं", "नही", "कोई नहीं", "कुछ नहीं", "कोई कार्ड नहीं", "no", "none", "nothing", "nahi", "nahin", "లేదు", "ఏదీ లేదు", "ఏమీ లేదు", "కార్డు లేదు"];

/** Parse a spoken insurance answer. Returns null when unclear (ask again). */
export function parseInsurance(text: string): Insurance | null {
  if (mentions(text, PMJAY) || (containsAny(text, PMJAY) && !containsAny(text, NONE))) return "pmjay";
  if (mentions(text, ESIC) || (containsAny(text, ESIC) && !containsAny(text, NONE))) return "esic";
  if (containsAny(text, NONE)) return "none";
  return null;
}
