import { NextResponse } from "next/server";
import { haalLidStatus } from "@/lib/leden";
import { createAdminClient } from "@/lib/supabase/admin";
import { eigenWoning, haalWoningen, maakWoning } from "@/lib/woningen";

// "Mijn woning" is een ledenfunctie.
async function lid() {
  const s = await haalLidStatus();
  return s.status === "lid" ? s : null;
}

export async function GET() {
  const l = await lid();
  if (!l) return NextResponse.json({ error: "Alleen voor leden" }, { status: 401 });
  return NextResponse.json(await haalWoningen(l.userId));
}

export async function POST(request: Request) {
  const l = await lid();
  if (!l) return NextResponse.json({ error: "Alleen voor leden" }, { status: 401 });
  try {
    const woning = await maakWoning(l.userId, await request.json());
    return NextResponse.json({ ok: true, woning });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Opslaan mislukt" }, { status: 400 });
  }
}

// Woning verbergen (archiveren). Er wordt niets verwijderd.
export async function PATCH(request: Request) {
  const l = await lid();
  if (!l) return NextResponse.json({ error: "Alleen voor leden" }, { status: 401 });
  const { id, gearchiveerd } = await request.json();
  if (!(await eigenWoning(l.userId, id))) return NextResponse.json({ error: "Woning niet gevonden" }, { status: 404 });
  const { error } = await createAdminClient().from("woningen").update({ gearchiveerd: gearchiveerd !== false }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
