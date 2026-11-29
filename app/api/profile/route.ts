import { NextResponse } from "next/server";
import { findProfilesByFamilyMobile, getProfile, newId, saveProfile } from "@/lib/store";
import { lookupRecord, normalizeMobile } from "@/lib/records";
import { LANGS, type Insurance, type Lang, type Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

// GET ?id=<profile>            -> profile (with alerts)
// GET ?family=<mobile>         -> profiles that list this mobile as family (family alert feed)
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const id = q.get("id");
  if (id) {
    const p = await getProfile(id);
    return p ? NextResponse.json(p) : NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const fam = normalizeMobile(q.get("family") ?? "");
  if (fam) return NextResponse.json(await findProfilesByFamilyMobile(fam));
  return NextResponse.json({ error: "id or family required" }, { status: 400 });
}

// POST {action:"lookup", mobile}  -> DEMO health-record lookup
// POST {action:"create", mobile, lang, insurance?, family:{name,mobile,relation}} -> new profile
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));

  if (body?.action === "lookup") {
    const rec = lookupRecord(String(body?.mobile ?? ""));
    return NextResponse.json(rec ? { found: true, record: rec } : { found: false });
  }

  if (body?.action === "create") {
    const mobile = normalizeMobile(String(body?.mobile ?? ""));
    const fMobile = normalizeMobile(String(body?.family?.mobile ?? ""));
    const fName = String(body?.family?.name ?? "").trim().slice(0, 40);
    if (!mobile || !fMobile || !fName) {
      return NextResponse.json({ error: "mother's mobile, family name and family mobile are required" }, { status: 400 });
    }
    const rec = lookupRecord(mobile);
    const lang: Lang = (LANGS as string[]).includes(body?.lang) ? body.lang : "hi";
    const manual: Insurance = ["pmjay", "esic", "none"].includes(body?.insurance) ? body.insurance : "none";
    const name = (rec?.name ?? String(body?.name ?? "").trim().slice(0, 40)) || "Amma";
    const profile: Profile = {
      id: newId(),
      createdAt: Date.now(),
      name,
      age: rec?.age ?? (Number(body?.age) || 65),
      mobile,
      lang,
      insurance: rec?.insurance ?? manual,
      insuranceSource: rec ? "health_record" : "family",
      cardMasked: rec?.cardMasked,
      family: [{ name: fName, mobile: fMobile, relation: String(body?.family?.relation ?? "son").slice(0, 20) }],
      alerts: [],
    };
    await saveProfile(profile);
    return NextResponse.json(profile);
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
