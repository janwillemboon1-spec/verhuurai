import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrCreateUser } from "@/lib/supabase/get-or-create-user";
import { berekenPrijs } from "@/lib/foto-optimizer/pricing";
import { verifieerCommunityToken } from "@/lib/community-tokens";
import { AIRBNB_FOTO_MAX, grootFormaat, isFotoUrl } from "@/lib/foto-optimizer/airbnb-fotos";
import { fotosDezeMaand, lidUitToken, limietMelding, tegoed } from "@/lib/foto-optimizer/maandlimiet";

export const maxDuration = 120;

function extFromType(type: string): string {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return "jpg";
}

/** Haalt een Airbnb-foto op in groot formaat. Alleen adressen van a0.muscache.com (gecontroleerd vóór de aanroep). */
async function downloadAirbnbFoto(f: { url: string; breedte?: unknown }): Promise<{ buffer: Buffer; type: string }> {
  const breedte = typeof f.breedte === "number" && f.breedte > 0 ? f.breedte : null;
  const res = await fetch(grootFormaat({ url: f.url, breedte }), { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Airbnb-foto ophalen mislukt (${res.status})`);
  const type = (res.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
  return { buffer: Buffer.from(await res.arrayBuffer()), type: ["image/png", "image/webp"].includes(type) ? type : "image/jpeg" };
}

export async function POST(request: Request) {
  try {
    const { naam, email, fotos, airbnbFotos, community_token } = await request.json();

    // Plan A: foto's van een Airbnb-advertentie. De server haalt ze op en zet ze zelf in de opslag.
    const viaAirbnb = Array.isArray(airbnbFotos);
    if (viaAirbnb) {
      if (!(await verifieerCommunityToken(community_token))) {
        return NextResponse.json({ error: "Alleen voor leden" }, { status: 403 });
      }
      if (airbnbFotos.length === 0 || airbnbFotos.length > AIRBNB_FOTO_MAX || !airbnbFotos.every((f: any) => isFotoUrl(f?.url))) {
        return NextResponse.json({ error: `Kies 1 tot ${AIRBNB_FOTO_MAX} foto's` }, { status: 400 });
      }
    }

    if (!naam?.trim() || !email?.trim() || (!viaAirbnb && (!Array.isArray(fotos) || fotos.length === 0))) {
      return NextResponse.json({ error: "Ongeldige invoer" }, { status: 400 });
    }
    const aantal: number = viaAirbnb ? airbnbFotos.length : fotos.length;
    if (aantal > 50) {
      return NextResponse.json({ error: "Maximaal 50 foto's toegestaan" }, { status: 400 });
    }

    // Leden: maandgrens. Controle vóór het ophalen/uploaden, zodat er niets voor niets gebeurt.
    const lid = community_token ? await lidUitToken(community_token) : null;
    if (lid) {
      const { over } = tegoed(await fotosDezeMaand(lid.userId));
      if (aantal > over) {
        return NextResponse.json({ error: limietMelding(over), limiet: true, over }, { status: 403 });
      }
    }

    // Airbnb: eerst alle foto's ophalen (5 tegelijk), zodat er geen halve sessie ontstaat als Airbnb weigert.
    let gedownload: { buffer: Buffer; type: string }[] = [];
    if (viaAirbnb) {
      const rij = airbnbFotos.map((f: any, i: number) => ({ f, i }));
      gedownload = new Array(rij.length);
      await Promise.all(
        Array.from({ length: 5 }, async () => {
          for (let item = rij.shift(); item; item = rij.shift()) gedownload[item.i] = await downloadAirbnbFoto(item.f);
        })
      );
    }

    const admin = createAdminClient();
    const prijsBerekening = berekenPrijs(aantal);

    // Bij leden hangt de sessie aan het account achter het token, zodat de maandgrens niet te omzeilen is met een ander e-mailadres.
    const userId = lid ? lid.userId : (await getOrCreateUser(email.trim())).userId;

    // Sessie aanmaken in DB
    const { data: sessie, error: sessieError } = await admin
      .from("foto_sessies")
      .insert({
        naam: naam.trim(),
        email: email.trim(),
        user_id: userId,
        status: "upload_bezig",
        aantal_fotos: aantal,
        totaal_prijs: prijsBerekening.totaal,
      })
      .select("id")
      .single();

    if (sessieError || !sessie) {
      throw new Error("Sessie aanmaken mislukt: " + sessieError?.message);
    }

    const sessieId = sessie.id;

    // Paden bepalen per foto (vóór insert zodat origineel_pad direct mee kan)
    const meta: { volgnummer: number; type: string }[] = viaAirbnb
      ? gedownload.map((g, i) => ({ volgnummer: i + 1, type: g.type }))
      : fotos;
    const fotoPaden = meta.map(f => ({
      volgnummer: f.volgnummer,
      pad: `${sessieId}/${String(f.volgnummer).padStart(3, "0")}.${extFromType(f.type)}`,
    }));

    if (viaAirbnb) {
      await Promise.all(
        fotoPaden.map(async (f, i) => {
          const { error } = await admin.storage
            .from("foto-originelen")
            .upload(f.pad, gedownload[i].buffer, { contentType: gedownload[i].type, upsert: true });
          if (error) throw new Error(`Opslaan foto ${f.volgnummer} mislukt: ${error.message}`);
        })
      );
    }

    // foto_bewerkingen aanmaken inclusief origineel_pad
    const { error: bewerkingError } = await admin.from("foto_bewerkingen").insert(
      fotoPaden.map(f => ({
        sessie_id: sessieId,
        volgnummer: f.volgnummer,
        origineel_pad: f.pad,
        status: "wachtrij",
      }))
    );

    if (bewerkingError) {
      console.error("foto_bewerkingen insert mislukt:", bewerkingError.message);
      throw new Error("Foto registratie mislukt: " + bewerkingError.message);
    }

    console.log(`[start] ${fotoPaden.length} bewerkingen aangemaakt voor sessie ${sessieId}${viaAirbnb ? " (via Airbnb)" : ""}`);

    // Airbnb: foto's staan al in de opslag, er hoeft niets meer geüpload te worden.
    if (viaAirbnb) return NextResponse.json({ sessieId, uploadTokens: [] });

    // Signed upload URLs genereren per foto
    const uploadTokens = await Promise.all(
      fotoPaden.map(async f => {
        const { data, error } = await admin.storage
          .from("foto-originelen")
          .createSignedUploadUrl(f.pad);
        if (error || !data) throw new Error("Upload URL genereren mislukt");
        return { volgnummer: f.volgnummer, pad: f.pad, token: data.token };
      })
    );

    return NextResponse.json({ sessieId, uploadTokens });
  } catch (error) {
    console.error("Foto optimizer start fout:", error);
    return NextResponse.json({ error: "Er ging iets mis bij het starten" }, { status: 500 });
  }
}
