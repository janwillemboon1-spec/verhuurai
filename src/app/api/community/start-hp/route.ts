import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { haalLidStatus } from "@/lib/leden";
import { verifieerCommunityToken } from "@/lib/community-tokens";
import { KANALEN, TOOLS_CONFIG } from "@/lib/tools-config";

export async function POST(request: Request) {
  try {
    const { token, airbnb_url, listing_naam, voornaam, taal, invoer, kanaal } = await request.json();

    // Ledenrechten alleen voor een ingelogd, actief lid. Het token moet ook van dit lid zijn.
    const lid = await haalLidStatus();
    if (lid.status !== "lid") {
      return NextResponse.json({ error: "Alleen voor ingelogde leden" }, { status: 401 });
    }
    const tokenEmail = await verifieerCommunityToken(token);
    if (!tokenEmail || tokenEmail !== lid.email) {
      return NextResponse.json({ error: "Ongeldige of verlopen toegangstoken" }, { status: 401 });
    }

    const handmatig = invoer === "handmatig";
    if (handmatig && !TOOLS_CONFIG.invoer.zelfInvullen) {
      return NextResponse.json({ error: "Zelf invullen staat uit" }, { status: 400 });
    }
    if (!handmatig) {
      if (!TOOLS_CONFIG.invoer.scrapen) {
        return NextResponse.json({ error: "Automatisch ophalen staat uit" }, { status: 400 });
      }
      if (!airbnb_url || !airbnb_url.includes("airbnb.")) {
        return NextResponse.json({ error: "Geldige Airbnb URL verplicht" }, { status: 400 });
      }
    }
    const kanaalWaarde = handmatig
      ? (KANALEN.some((k) => k.waarde === kanaal) ? kanaal : "anders")
      : "airbnb";

    const admin = createAdminClient();

    // Voorkom duplicaten: check of er al een abonnement is met dit token
    const { data: bestaand } = await admin
      .from("abonnementen")
      .select("id")
      .eq("stripe_session_id", token)
      .maybeSingle();

    if (bestaand) {
      return NextResponse.json({ abonnementId: bestaand.id, token });
    }

    const basis = {
      user_id: lid.userId,
      airbnb_url: handmatig ? (airbnb_url?.trim() || null) : airbnb_url.trim(),
      listing_naam: listing_naam?.trim() || null,
      voornaam: voornaam?.trim() || null,
      taal: taal || "nl",
      frequentie: "eenmalig",
      status: "active",
      stripe_session_id: token,
    };
    // Kanaal/invoer alleen meesturen bij plan B, zodat de gewone route niet afhangt van de nieuwe kolommen.
    const rij = handmatig ? { ...basis, kanaal: kanaalWaarde, invoer: "handmatig" } : basis;

    const { data: abo, error } = await admin.from("abonnementen").insert(rij).select().single();

    if (!abo) {
      console.error("Community start-hp insert fout:", error);
      return NextResponse.json({ error: "Abonnement aanmaken mislukt" }, { status: 500 });
    }

    return NextResponse.json({ abonnementId: abo.id, token });
  } catch (error) {
    console.error("Community start-hp fout:", error);
    return NextResponse.json({ error: "Er ging iets mis" }, { status: 500 });
  }
}
