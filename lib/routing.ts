import hospitals from "../data/hospitals.json";
import schemes from "../data/schemes.json";
import type { Department, Insurance, Lang, Routing } from "./types";

type DeptRoom = { room: string; floor: number };

const TEMPLATE: Record<Lang, string> = {
  hi: "{hospital} जाएँ। {dept} विभाग, कमरा नंबर {room}, {floor}। साथ लाएँ: {docs}। {cost} इलाज डॉक्टर ही तय करेंगे।",
  te: "{hospital} కి వెళ్ళండి. {dept}, గది నంబర్ {room}, {floor}. తీసుకురండి: {docs}. {cost} చికిత్స డాక్టర్ గారే నిర్ణయిస్తారు.",
  en: "Go to {hospital}. {dept}, room number {room}, {floor}. Bring: {docs}. {cost} The doctor decides your treatment.",
};

export function buildRouting(department: Department, insurance: Insurance, lang: Lang): Routing {
  const h = hospitals.hospitals.find((x) => x.accepts.includes(insurance)) ?? hospitals.hospitals[0];
  const deptRoom: DeptRoom =
    (h.departments as Record<string, DeptRoom>)[department] ?? h.departments["General Medicine"];
  const deptName =
    (hospitals.department_names as Record<string, Record<Lang, string>>)[department]?.[lang] ?? department;
  const s = schemes[insurance];
  const r = {
    hospital: h.name[lang],
    department: deptName,
    room: deptRoom.room,
    floor: hospitals.floors[lang][deptRoom.floor],
    documents: s.documents[lang],
    cost: s.cost[lang],
  };
  const spoken = TEMPLATE[lang]
    .replace("{hospital}", r.hospital)
    .replace("{dept}", r.department)
    .replace("{room}", r.room)
    .replace("{floor}", r.floor)
    .replace("{docs}", r.documents.join(", "))
    .replace("{cost}", r.cost);
  return { ...r, spoken };
}

export const INSURANCE_LABEL_EN: Record<Insurance, string> = {
  pmjay: schemes.pmjay.label_en,
  esic: schemes.esic.label_en,
  none: schemes.none.label_en,
};
