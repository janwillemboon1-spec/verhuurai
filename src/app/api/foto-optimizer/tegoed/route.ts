import { NextResponse } from "next/server";
import { fotosDezeMaand, lidUitToken, tegoed } from "@/lib/foto-optimizer/maandlimiet";

// Hoeveel foto's een lid deze maand nog kan laten bewerken.
export async function POST(request: Request) {
  try {
    const { community_token } = await request.json().catch(() => ({}));
    const lid = await lidUitToken(community_token);
    if (!lid) return NextResponse.json({ error: "Alleen voor leden" }, { status: 403 });
    return NextResponse.json(tegoed(await fotosDezeMaand(lid.userId)));
  } catch (error) {
    console.error("[tegoed] fout:", error);
    return NextResponse.json({ error: "Tegoed ophalen mislukt" }, { status: 500 });
  }
}
