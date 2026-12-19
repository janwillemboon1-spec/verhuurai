import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { bewerkMetOpenAI } from "@/lib/foto-optimizer/openai-bewerking";
import {
  bouwCameraAnglePrompt,
  bouwMensenPrompt,
  voerKwaliteitscheckUit,
  type CameraAngleRichting,
  type EnhancementModus,
  type GuestAantal,
  type GuestActiviteit,
  type GuestType,
  type GuestZichtbaarheid,
} from "@/lib/foto-optimizer/claude-analyse";

const ADMIN_EMAIL = "info@bnbassistant.com";

export const maxDuration = 300;

interface MensenPayload {
  aantal: GuestAantal;
  type: GuestType;
  activiteit: GuestActiviteit;
  zichtbaarheid: GuestZichtbaarheid;
}

export async function POST(request: Request) {
  try {
    const { bewerkingId, adminModus, modus, angle, mensen } = (await request.json()) as {
      bewerkingId?: string;
      adminModus?: boolean;
      modus?: EnhancementModus;
      angle?: CameraAngleRichting;
      mensen?: MensenPayload;
    };

    const gekozenModus: EnhancementModus = modus ?? "premium";

    if (!bewerkingId) {
      return NextResponse.json({ error: "bewerkingId verplicht" }, { status: 400 });
    }

    const angleActief = !!angle && angle !== "origineel";
    if (!angleActief && !mensen) {
      return NextResponse.json({ error: "Kies minstens één wijziging (camera angle of mensen)" }, { status: 400 });
    }

    // Admin-check via sessie cookie
    let isAdmin = false;
    if (adminModus) {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      isAdmin = user?.email === ADMIN_EMAIL;
      if (!isAdmin) {
        return NextResponse.json({ error: "Geen toegang" }, { status: 403 });
      }
    }

    const admin = createAdminClient();

    const { data: bewerking, error } = await admin
      .from("foto_bewerkingen")
      .select("id, sessie_id, volgnummer, origineel_pad, bewerkt_pad, gebruiker_herverwerkt_op, analyse_json")
      .eq("id", bewerkingId)
      .single();

    if (error || !bewerking) {
      return NextResponse.json({ error: "Foto niet gevonden" }, { status: 404 });
    }

    // Gebruiker mag slechts 1x herverwerken (zelfde krediet als de Snelle-fix-tab)
    if (!isAdmin && bewerking.gebruiker_herverwerkt_op) {
      return NextResponse.json({ error: "Al herverwerkt" }, { status: 409 });
    }

    // Download de meest recente versie: bewerkt_pad heeft voorrang op origineel
    let blob: Blob | null = null;
    if (bewerking.bewerkt_pad) {
      const { data } = await admin.storage.from("foto-bewerkt").download(bewerking.bewerkt_pad);
      blob = data;
    }
    if (!blob && bewerking.origineel_pad) {
      const { data } = await admin.storage.from("foto-originelen").download(bewerking.origineel_pad);
      blob = data;
    }

    if (!blob) {
      return NextResponse.json({ error: "Foto niet gevonden in storage" }, { status: 404 });
    }

    const basisBuffer = Buffer.from(await blob.arrayBuffer());

    let sharpBuffer: Buffer = basisBuffer;
    let isLandscape = true;
    try {
      const { verwerkMetSharp } = await import("@/lib/foto-optimizer/sharp-verwerking");
      const r = await verwerkMetSharp(basisBuffer);
      sharpBuffer = r.buffer;
      isLandscape = r.isLandscape;
    } catch (sharpErr) {
      console.error("Sharp fout geavanceerde herverwerking, gebruik origineel:", sharpErr);
    }

    let huidigeBuffer = sharpBuffer;
    const diagnose: Record<string, unknown> = {};

    // Stap 1: camera angle (losse generatieve stap, gevolgd door een QC-check puur voor logging)
    if (angleActief) {
      const anglePrompt = bouwCameraAnglePrompt(angle!, gekozenModus);
      const angleResultaat = await bewerkMetOpenAI(huidigeBuffer, anglePrompt, isLandscape);
      diagnose.angle = { richting: angle, modus: gekozenModus, prompt: anglePrompt };
      try {
        diagnose.angleQc = await voerKwaliteitscheckUit(huidigeBuffer, angleResultaat);
      } catch (qcErr) {
        console.error("QC-check na angle-wijziging mislukt:", qcErr);
      }
      huidigeBuffer = angleResultaat;
    }

    // Stap 2: mensen toevoegen (losse generatieve stap, op basis van het resultaat van stap 1)
    if (mensen) {
      const mensenPrompt = bouwMensenPrompt(mensen.aantal, mensen.type, mensen.activiteit, mensen.zichtbaarheid, gekozenModus);
      const mensenResultaat = await bewerkMetOpenAI(huidigeBuffer, mensenPrompt, isLandscape);
      diagnose.mensen = { ...mensen, modus: gekozenModus, prompt: mensenPrompt };
      huidigeBuffer = mensenResultaat;
    }

    // Eind-QC ter logging (geen automatische herkansing in deze on-demand actie)
    try {
      diagnose.eindQc = await voerKwaliteitscheckUit(sharpBuffer, huidigeBuffer);
    } catch (qcErr) {
      console.error("Eind-QC geavanceerde herverwerking mislukt:", qcErr);
    }

    const sessieId = bewerking.sessie_id;
    const suffix = isAdmin ? `_ag${Date.now()}` : "_g";
    const bewerktPad = `${sessieId}/${String(bewerking.volgnummer).padStart(3, "0")}_bewerkt${suffix}.png`;

    const { error: uploadError } = await admin.storage
      .from("foto-bewerkt")
      .upload(bewerktPad, huidigeBuffer, { contentType: "image/png", upsert: true });

    if (uploadError) {
      console.error("Upload geavanceerde herverwerking mislukt:", uploadError.message);
      return NextResponse.json({ error: "Upload mislukt: " + uploadError.message }, { status: 500 });
    }

    const bestaandeAnalyseJson = (bewerking.analyse_json as Record<string, unknown> | null) ?? {};
    const updates: Record<string, unknown> = {
      bewerkt_pad: bewerktPad,
      analyse_json: { ...bestaandeAnalyseJson, geavanceerdeHerverwerking: diagnose },
    };
    if (!isAdmin) updates.gebruiker_herverwerkt_op = new Date().toISOString();

    await admin.from("foto_bewerkingen").update(updates).eq("id", bewerkingId);

    const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const nieuweUrl = `${base}/storage/v1/object/public/foto-bewerkt/${bewerktPad}`;

    return NextResponse.json({ ok: true, nieuweUrl });
  } catch (err) {
    console.error("Geavanceerde herverwerking fout:", err);
    return NextResponse.json({ error: "Herverwerking mislukt" }, { status: 500 });
  }
}
