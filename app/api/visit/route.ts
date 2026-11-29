import { NextResponse } from "next/server";
import { addTurn, createVisit, getProfile, getVisit, listVisits, saveVisit } from "@/lib/store";
import { t } from "@/lib/i18n";
import { LANGS, type Lang } from "@/lib/types";

export const dynamic = "force-dynamic";

// GET ?id=x -> one visit; GET -> recent visits (doctor list)
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const v = await getVisit(id);
    return v ? NextResponse.json(v) : NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json(await listVisits());
}

// POST {lang, profileId?} -> new visit with the greeting as the first assistant turn.
// With a profile (set up earlier by the family) the visit carries her name and insurance from the health record.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const profile = await getProfile(body?.profileId);
  const lang: Lang = (LANGS as string[]).includes(body?.lang) ? body.lang : (profile?.lang ?? "hi");
  const v = await createVisit(lang);
  if (profile) {
    v.profileId = profile.id;
    v.patientName = profile.name;
    v.patientAge = profile.age;
    v.insurance = profile.insurance;
    v.insuranceSource = profile.insuranceSource;
  }
  addTurn(v, "assistant", profile ? t(lang, "greetNamed", { name: profile.name.split(" ")[0] }) : t(lang, "greet"));
  await saveVisit(v);
  return NextResponse.json(v);
}
