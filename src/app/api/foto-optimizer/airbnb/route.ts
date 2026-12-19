import { NextResponse } from "next/server";
import { verifieerCommunityToken } from "@/lib/community-tokens";
import { AirbnbFout, haalAirbnbFotos, kleinFormaat } from "@/lib/foto-optimizer/airbnb-fotos";

export const maxDuration = 180;

// Fotolijst van een Airbnb-advertentie, voor het kiesscherm van de Photo Optimizer. Alleen voor leden.
export async function POST(request: Request) {
  const { link, community_token } = await request.json().catch(() => ({}));
  if (!(await verifieerCommunityToken(community_token))) {
    return NextResponse.json({ error: "Deze functie is alleen voor leden van de Superhost Community." }, { status: 403 });
  }
  if (typeof link !== "string" || !link.trim() || link.length > 2000) {
    return NextResponse.json({ error: "Plak de link van je Airbnb-advertentie." }, { status: 400 });
  }
  try {
    const a = await haalAirbnbFotos(link);
    return NextResponse.json({
      titel: a.titel,
      fotos: a.fotos.map((f) => ({ url: f.url, breedte: f.breedte, bijschrift: f.bijschrift, klein: kleinFormaat(f.url) })),
    });
  } catch (err) {
    if (err instanceof AirbnbFout) return NextResponse.json({ error: err.message }, { status: 422 });
    console.error("[airbnb] ophalen mislukt:", err);
    return NextResponse.json({ error: "Het lukte nu niet om de foto's op te halen. Upload je foto's zelf." }, { status: 500 });
  }
}
