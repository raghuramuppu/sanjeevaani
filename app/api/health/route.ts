import { NextResponse } from "next/server";
import { health } from "@/lib/config";
import { storeBackend } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ...health(), store: storeBackend() });
}
