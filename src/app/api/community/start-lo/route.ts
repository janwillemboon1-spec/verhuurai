import { NextResponse } from "next/server";
import { haalLidStatus } from "@/lib/leden";
import { v4 as uuidv4 } from "uuid";
import { eigenWoning } from "@/lib/woningen";
import { fairUseMelding, logGebruik } from "@/lib/gebruik";

declare global {
  var sessies: Map<string, any>;
}
if (!global.sessies) global.sessies = new Map();

export async function POST(request: Request) {
  try {
    // Ledenrechten alleen voor een ingelogd, actief lid.
    const lid = await haalLidStatus();
    if (lid.status !== "lid") {
      return NextResponse.json({ error: "Alleen voor ingelogde leden" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const woning = body?.woning_id ? await eigenWoning(lid.userId, body.woning_id) : null;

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
      userId: lid.userId,
      woningId: woning?.id ?? null,
    });

    await logGebruik({ userId: lid.userId, email: lid.email, tool: "listing-optimizer", woningId: woning?.id });
    return NextResponse.json({ sessieId, fairUse: await fairUseMelding(lid.userId, woning?.id) });
  } catch (error) {
    console.error("Community start-lo fout:", error);
    return NextResponse.json({ error: "Sessie aanmaken mislukt" }, { status: 500 });
  }
}
