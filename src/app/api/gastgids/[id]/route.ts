import { NextResponse } from "next/server";
import { vereisLedentool } from "@/lib/ledentools";
import { GIDS_TALEN, KORT_MAX, SECTIES, controleerGidsInvoer, schoonLinks, type GidsInhoud, type GidsTaal } from "@/lib/gastgids";
import { eigenGids, gidsUrl, werkGidsBij } from "@/lib/gastgidsen-db";

// GET: één eigen gids. PATCH: teksten en vaste gegevens aanpassen (zonder AI), of offline halen.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const toegang = await vereisLedentool("gastgids");
  if ("antwoord" in toegang) return toegang.antwoord;
  const gids = await eigenGids(toegang.lid.userId, params.id);
  if (!gids) return NextResponse.json({ fout: "nietGevonden" }, { status: 404 });
  return NextResponse.json({ id: gids.id, slug: gids.slug, url: gidsUrl(gids.slug), inhoud: gids.inhoud });
}

const TEKST_MAX = 4000;

function geldigeInhoud(inhoud: GidsInhoud | undefined): inhoud is GidsInhoud {
  if (!inhoud || controleerGidsInvoer(inhoud.invoer)) return false;
  for (const [taal, t] of Object.entries(inhoud.teksten || {})) {
    if (!GIDS_TALEN.includes(taal as GidsTaal) || !t) return false;
    if (typeof t.welkom !== "string" || t.welkom.length > TEKST_MAX) return false;
    if (!Array.isArray(t.secties)) return false;
    for (const s of t.secties) {
      if (!SECTIES.includes(s.sleutel) || typeof s.tekst !== "string" || s.tekst.length > TEKST_MAX) return false;
    }
  }
  return Object.values(inhoud.invoer.vast).every((v) => v.length <= KORT_MAX);
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const toegang = await vereisLedentool("gastgids");
  if ("antwoord" in toegang) return toegang.antwoord;
  const { lid } = toegang;
  const gids = await eigenGids(lid.userId, params.id);
  if (!gids) return NextResponse.json({ fout: "nietGevonden" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  try {
    if (body.gearchiveerd === true) {
      await werkGidsBij(lid.userId, gids.id, { gearchiveerd: true });
      return NextResponse.json({ ok: true });
    }
    const inhoud = body.inhoud as GidsInhoud | undefined;
    if (inhoud?.invoer && typeof inhoud.invoer === "object") inhoud.invoer = { ...inhoud.invoer, links: schoonLinks(inhoud.invoer.links) };
    if (!geldigeInhoud(inhoud)) return NextResponse.json({ fout: "ongeldig" }, { status: 400 });
    // Alleen talen bewaren die de gids heeft
    const teksten = Object.fromEntries(inhoud.invoer.talen.filter((t) => inhoud.teksten[t]).map((t) => [t, inhoud.teksten[t]]));
    await werkGidsBij(lid.userId, gids.id, { inhoud: { invoer: inhoud.invoer, teksten } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[gastgids] bijwerken:", err instanceof Error ? err.message : err);
    return NextResponse.json({ fout: "mislukt" }, { status: 502 });
  }
}
