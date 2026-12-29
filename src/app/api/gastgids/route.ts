import { NextResponse } from "next/server";
import { AiWeigering, vereisLedentool, vraagAiJson } from "@/lib/ledentools";
import { logGebruik } from "@/lib/gebruik";
import {
  GIDS_SYSTEEM,
  bouwGidsBericht,
  controleerGidsInvoer,
  gidsSchema,
  schoonLinks,
  schoonTeksten,
  type GidsInvoer,
} from "@/lib/gastgids";
import { eigenGids, eigenGidsen, gidsUrl, maakGids, werkGidsBij } from "@/lib/gastgidsen-db";

// GET: eigen gastgidsen. POST: gids maken (of opnieuw laten schrijven met `id`) met de AI.
export async function GET() {
  const toegang = await vereisLedentool("gastgids");
  if ("antwoord" in toegang) return toegang.antwoord;
  try {
    const lijst = await eigenGidsen(toegang.lid.userId);
    return NextResponse.json({ gidsen: lijst.map((g) => ({ ...g, url: gidsUrl(g.slug) })) });
  } catch (err) {
    console.error("[gastgids] lijst:", err instanceof Error ? err.message : err);
    return NextResponse.json({ gidsen: [] });
  }
}

export async function POST(request: Request) {
  const toegang = await vereisLedentool("gastgids", { aiRem: true });
  if ("antwoord" in toegang) return toegang.antwoord;
  const { lid } = toegang;

  let body: { invoer?: GidsInvoer; id?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ fout: "ongeldig" }, { status: 400 });
  }
  const invoer = body.invoer && typeof body.invoer === "object" ? { ...body.invoer, links: schoonLinks(body.invoer.links) } : undefined;
  const fout = controleerGidsInvoer(invoer);
  if (fout || !invoer) return NextResponse.json({ fout: fout || "ongeldig" }, { status: 400 });

  const bestaand = body.id ? await eigenGids(lid.userId, body.id) : null;
  if (body.id && !bestaand) return NextResponse.json({ fout: "nietGevonden" }, { status: 404 });

  try {
    // Alleen de notities gaan naar de AI; wifi, adres en telefoonnummer niet.
    const ruw = await vraagAiJson<{ teksten: { taal: string; welkom: string; secties: { sleutel: string; tekst: string }[] }[] }>({
      system: GIDS_SYSTEEM,
      gebruiker: bouwGidsBericht(invoer),
      schema: gidsSchema(invoer.talen),
      maxTokens: 12000,
      inspanning: "low",
    });
    const teksten = schoonTeksten(invoer.talen, ruw.teksten || []);
    if (!invoer.talen.every((t) => teksten[t])) throw new Error("Niet alle talen terug");

    const inhoud = { invoer, teksten };
    let id: string, slug: string;
    if (bestaand) {
      await werkGidsBij(lid.userId, bestaand.id, { inhoud });
      id = bestaand.id;
      slug = bestaand.slug;
    } else {
      const rij = await maakGids(lid.userId, lid.email, inhoud);
      id = rij.id;
      slug = rij.slug;
    }
    await logGebruik({ userId: lid.userId, email: lid.email, tool: "gastgids" });
    return NextResponse.json({ id, slug, url: gidsUrl(slug), inhoud });
  } catch (err) {
    if (err instanceof AiWeigering) return NextResponse.json({ fout: "geweigerd" }, { status: 422 });
    console.error("[gastgids] maken:", err instanceof Error ? err.message : err);
    return NextResponse.json({ fout: "mislukt" }, { status: 502 });
  }
}
