import { NextResponse } from "next/server";
import { AiWeigering, vereisLedentool, vraagAiJson } from "@/lib/ledentools";
import { logGebruik } from "@/lib/gebruik";
import { kanaalNaam } from "@/lib/tools-config";
import {
  REVIEW_ANTWOORD_SCHEMA,
  REVIEW_ANTWOORD_SYSTEEM,
  bouwReviewAntwoordBericht,
  controleerReviewAntwoordInvoer,
  type ReviewAntwoordInvoer,
  type ReviewAntwoordUitvoer,
} from "@/lib/review-antwoord-prompt";

// Concept-antwoord op een gastreview. Alleen leden. Er wordt niets opgeslagen behalve dat de tool gebruikt is.
export async function POST(request: Request) {
  const toegang = await vereisLedentool("reviewAntwoord", { aiRem: true });
  if ("antwoord" in toegang) return toegang.antwoord;
  const { lid } = toegang;

  let body: Partial<ReviewAntwoordInvoer> & { kanaal?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ fout: "ongeldig" }, { status: 400 });
  }
  const fout = controleerReviewAntwoordInvoer(body);
  if (fout) return NextResponse.json({ fout }, { status: 400 });

  const invoer: ReviewAntwoordInvoer = {
    review: body.review!,
    kanaal: kanaalNaam(body.kanaal),
    toon: body.toon!,
    taal: body.taal!,
    naam: body.naam,
    context: body.context,
    stijlvoorbeeld: body.stijlvoorbeeld,
    uiTaal: body.uiTaal === "en" ? "en" : "nl",
  };

  try {
    const uit = await vraagAiJson<ReviewAntwoordUitvoer>({
      system: REVIEW_ANTWOORD_SYSTEEM,
      gebruiker: bouwReviewAntwoordBericht(invoer),
      schema: REVIEW_ANTWOORD_SCHEMA,
      maxTokens: 4000,
      inspanning: "low",
    });
    if (!uit.antwoord?.trim()) throw new Error("Leeg antwoord");
    await logGebruik({ userId: lid.userId, email: lid.email, tool: "review-antwoord" });
    return NextResponse.json(uit);
  } catch (err) {
    if (err instanceof AiWeigering) return NextResponse.json({ fout: "geweigerd" }, { status: 422 });
    console.error("[review-antwoord]", err instanceof Error ? err.message : err);
    return NextResponse.json({ fout: "mislukt" }, { status: 502 });
  }
}
