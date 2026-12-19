import { NextRequest, NextResponse } from "next/server";
import { ledenToolAan } from "@/lib/ledentools";
import { zetAfvinken } from "@/lib/kalender-db";

export const dynamic = "force-dynamic";
// Nooit databasevragen cachen: lidmaatschap, links en codes moeten altijd actueel zijn.
export const fetchCache = "force-no-store";

// De schoonmaker (zonder account) vinkt punten af voor een wisseldag: { woningId, datum, afgevinkt: string[], klaar }.
export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  if (!ledenToolAan("kalender")) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const fout = await zetAfvinken(params.token, body);
  if (fout === "niet-gevonden") return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });
  if (fout === "datum") return NextResponse.json({ error: "Deze dag kan niet meer worden aangepast." }, { status: 400 });
  if (fout) return NextResponse.json({ error: "Opslaan mislukt. Probeer het opnieuw." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
