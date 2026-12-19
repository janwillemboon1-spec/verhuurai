import { createAdminClient } from "@/lib/supabase/admin";
import {
  analyseFoto,
  bouwEnhancementPrompt,
  voerKwaliteitscheckUit,
  type EnhancementModus,
} from "@/lib/foto-optimizer/claude-analyse";

async function verwerkEenFoto(
  sessieId: string,
  bewerking: { id: string; volgnummer: number; origineel_pad: string }
): Promise<void> {
  const admin = createAdminClient();

  await admin
    .from("foto_bewerkingen")
    .update({ status: "verwerking" })
    .eq("id", bewerking.id);

  const { data: blob, error: downloadError } = await admin.storage
    .from("foto-originelen")
    .download(bewerking.origineel_pad);

  if (downloadError || !blob) {
    throw new Error(`Download mislukt: ${downloadError?.message}`);
  }

  const origineelBuffer = Buffer.from(await blob.arrayBuffer());

  let sharpBuffer: Buffer = origineelBuffer;
  let isLandscape = true;
  try {
    const { verwerkMetSharp } = await import("@/lib/foto-optimizer/sharp-verwerking");
    const sharpResultaat = await verwerkMetSharp(origineelBuffer);
    sharpBuffer = sharpResultaat.buffer;
    isLandscape = sharpResultaat.isLandscape;
    console.log(`[verwerker] Sharp OK foto ${bewerking.volgnummer}`);
  } catch (sharpErr) {
    console.error(`[verwerker] Sharp fout foto ${bewerking.volgnummer}, gebruik origineel:`, sharpErr);
  }

  const analyse = await analyseFoto(sharpBuffer);

  // Bij hoog hallucinatierisico direct de terughoudende modus gebruiken, ook bij de eerste poging
  const modus: EnhancementModus = analyse.risk_of_ai_hallucination === "high" ? "safe" : "premium";
  const prompt = bouwEnhancementPrompt(analyse, modus);

  const { bewerkMetOpenAI } = await import("@/lib/foto-optimizer/openai-bewerking");

  let resultBuffer: Buffer = sharpBuffer;
  let aiGelukt = false;
  let qc: Awaited<ReturnType<typeof voerKwaliteitscheckUit>> | null = null;
  let qcHerkansing: Awaited<ReturnType<typeof voerKwaliteitscheckUit>> | null = null;
  let pogingen = 1;

  try {
    resultBuffer = await bewerkMetOpenAI(sharpBuffer, prompt, isLandscape);
    aiGelukt = true;
  } catch (aiErr) {
    console.error(`[verwerker] gpt-image-1 fout foto ${bewerking.volgnummer}:`, aiErr);
  }

  if (aiGelukt) {
    try {
      qc = await voerKwaliteitscheckUit(sharpBuffer, resultBuffer);
    } catch (qcErr) {
      console.error(`[verwerker] QC-check fout foto ${bewerking.volgnummer}:`, qcErr);
    }

    // Eén herkansing met de strengere Safe-modus als de QC afkeurt
    if (qc && qc.approve === false) {
      pogingen = 2;
      const retryPrompt = bouwEnhancementPrompt(analyse, "safe", qc.misleading_changes_detected);
      try {
        const herkansingBuffer = await bewerkMetOpenAI(sharpBuffer, retryPrompt, isLandscape);
        resultBuffer = herkansingBuffer;
        try {
          qcHerkansing = await voerKwaliteitscheckUit(sharpBuffer, resultBuffer);
        } catch (qcErr) {
          console.error(`[verwerker] QC-check herkansing fout foto ${bewerking.volgnummer}:`, qcErr);
        }
      } catch (retryErr) {
        console.error(`[verwerker] Herkansing gpt-image-1 fout foto ${bewerking.volgnummer}:`, retryErr);
        // resultBuffer blijft de (afgekeurde) eerste poging — beter dan niets leveren
      }
    }
  }

  const ext = aiGelukt ? "png" : "jpg";
  const bewerktPad = `${sessieId}/${String(bewerking.volgnummer).padStart(3, "0")}_bewerkt.${ext}`;
  const contentType = aiGelukt ? "image/png" : "image/jpeg";

  const { error: uploadError } = await admin.storage
    .from("foto-bewerkt")
    .upload(bewerktPad, resultBuffer, { contentType, upsert: true });

  if (uploadError) {
    throw new Error(`Upload bewerkt mislukt: ${uploadError.message}`);
  }

  console.log(`[verwerker] Upload OK foto ${bewerking.volgnummer}: ${bewerktPad}`);

  // Één gecombineerde update — minder kans op gedeeltelijk succes
  const { error: updateError } = await admin
    .from("foto_bewerkingen")
    .update({
      bewerkt_pad: bewerktPad,
      status: "klaar",
      ruimte: analyse.room_type,
      analyse_json: {
        analyse,
        modus,
        prompt,
        qc,
        qcHerkansing,
        pogingen,
        aiGelukt,
      },
      klaar_op: new Date().toISOString(),
    })
    .eq("id", bewerking.id);

  if (updateError) {
    // Niet gooien: de foto staat al in storage en de resultaatpagina kan het pad
    // reconstrueren op basis van sessieId + volgnummer. Wel loggen voor diagnose.
    console.error(`[verwerker] DB update mislukt foto ${bewerking.volgnummer}:`, updateError.message, updateError);
  } else {
    console.log(`[verwerker] Foto ${bewerking.volgnummer} klaar`);
  }
}

export async function verwerkSessie(sessieId: string): Promise<void> {
  const admin = createAdminClient();

  // Haal alle nog te verwerken foto's op (wachtrij óf vastgelopen in verwerking)
  const { data: bewerkingen, error } = await admin
    .from("foto_bewerkingen")
    .select("id, volgnummer, origineel_pad")
    .eq("sessie_id", sessieId)
    .in("status", ["wachtrij", "verwerking"])
    .order("volgnummer", { ascending: true });

  if (error || !bewerkingen) {
    throw new Error("Foto's ophalen mislukt: " + error?.message);
  }

  console.log(`[verwerker] Start verwerking sessie ${sessieId}: ${bewerkingen.length} foto's`);

  await Promise.all(
    bewerkingen.map(async (bewerking) => {
      try {
        await verwerkEenFoto(sessieId, bewerking);
      } catch (err) {
        console.error(`[verwerker] Foto ${bewerking.volgnummer} mislukt:`, err);
        await admin
          .from("foto_bewerkingen")
          .update({
            status: "fout",
            overgeslagen_reden: err instanceof Error ? err.message : "Onbekende fout",
            klaar_op: new Date().toISOString(),
          })
          .eq("id", bewerking.id);
      }
    })
  );

  const { error: sessieError } = await admin
    .from("foto_sessies")
    .update({ status: "klaar", klaar_op: new Date().toISOString() })
    .eq("id", sessieId);

  if (sessieError) {
    console.error(`[verwerker] Sessie afronden mislukt:`, sessieError.message);
  } else {
    console.log(`[verwerker] Sessie ${sessieId} klaar`);
  }
}
