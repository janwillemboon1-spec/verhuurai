import { NextRequest, NextResponse } from "next/server";
import { vereisLedentool } from "@/lib/ledentools";
import { logGebruik } from "@/lib/gebruik";
import { kalenderOverzicht, vernieuwLink, voegFeedToe, werkInstellingenBij, zetFeedUit } from "@/lib/kalender-db";

export const dynamic = "force-dynamic";
// Nooit databasevragen cachen: lidmaatschap, links en codes moeten altijd actueel zijn.
export const fetchCache = "force-no-store";

// GET: overzicht van alle woningen (links, waarschuwingen, wissels). ?vers=1 haalt de links opnieuw op.
export async function GET(req: NextRequest) {
  const poort = await vereisLedentool("kalender");
  if ("antwoord" in poort) return poort.antwoord;
  try {
    const overzicht = await kalenderOverzicht(poort.lid.userId, poort.lid.email, { vers: req.nextUrl.searchParams.get("vers") === "1" });
    return NextResponse.json(overzicht);
  } catch (err) {
    console.error("[kalender] overzicht:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Laden mislukt. Probeer het zo opnieuw." }, { status: 500 });
  }
}

// POST: { actie, woningId, ... }
export async function POST(req: NextRequest) {
  const poort = await vereisLedentool("kalender");
  if ("antwoord" in poort) return poort.antwoord;
  const { userId, email } = poort.lid;
  const body = await req.json().catch(() => ({}));
  const woningId = typeof body.woningId === "string" ? body.woningId : "";
  let fout: string | null;
  try {
    switch (body.actie) {
      case "link-toevoegen":
        fout = await voegFeedToe(userId, email, woningId, body.kanaal, body.url);
        if (!fout) await logGebruik({ userId, email, tool: "kalender", woningId });
        break;
      case "link-weghalen":
        fout = await zetFeedUit(userId, body.feedId);
        break;
      case "instellingen":
        fout = await werkInstellingenBij(userId, email, woningId, body);
        break;
      case "nieuwe-link":
        fout = await vernieuwLink(userId, email, woningId, body.soort === "export" ? "export" : body.soort === "schoonmaak-alles" ? "schoonmaak-alles" : "schoonmaak");
        break;
      default:
        fout = "Onbekende actie.";
    }
  } catch (err) {
    console.error("[kalender] actie:", err instanceof Error ? err.message : err);
    fout = "Er ging iets mis. Probeer het opnieuw.";
  }
  if (fout) return NextResponse.json({ error: fout }, { status: 400 });
  return NextResponse.json({ ok: true });
}
