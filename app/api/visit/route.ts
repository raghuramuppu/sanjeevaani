import { NextResponse } from "next/server";
import { addTurn, createVisit, getVisit, listVisits, saveVisit } from "@/lib/store";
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

// POST {lang} -> new visit with the greeting as the first assistant turn
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const lang: Lang = (LANGS as string[]).includes(body?.lang) ? body.lang : "hi";
  const v = await createVisit(lang);
  addTurn(v, "assistant", t(lang, "greet"));
  await saveVisit(v);
  return NextResponse.json(v);
}
