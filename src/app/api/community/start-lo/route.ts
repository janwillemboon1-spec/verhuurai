import { NextResponse } from "next/server";
import { haalLidStatus } from "@/lib/leden";
import { v4 as uuidv4 } from "uuid";

declare global {
  var sessies: Map<string, any>;
}
if (!global.sessies) global.sessies = new Map();

export async function POST() {
  try {
    // Ledenrechten alleen voor een ingelogd, actief lid.
    const lid = await haalLidStatus();
    if (lid.status !== "lid") {
      return NextResponse.json({ error: "Alleen voor ingelogde leden" }, { status: 401 });
    }

    const sessieId = uuidv4();
    global.sessies.set(sessieId, {
      id: sessieId,
      email: lid.email,
      naam: lid.email.split("@")[0],
      pakket: "listing-optimizer",
      credits: 1,
      gebruiktCredits: 0,
      aangemaakt: new Date().toISOString(),
      betaald: true,
      community: true,
    });

    return NextResponse.json({ sessieId });
  } catch (error) {
    console.error("Community start-lo fout:", error);
    return NextResponse.json({ error: "Sessie aanmaken mislukt" }, { status: 500 });
  }
}
