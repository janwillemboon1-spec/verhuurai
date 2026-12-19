import { createAdminClient } from "@/lib/supabase/admin";
import { analyseMetClaude } from "@/lib/foto-optimizer/claude-analyse";
import { controleerBewerking, herstelInstructie, type Verandering } from "@/lib/foto-optimizer/controle";

interface Gecontroleerd {
  buffer: Buffer;
  controle: { goed: boolean; pogingen: number; veranderingen: Verandering[]; duidelijk: number; fout?: string };
}

/**
 * Maakt een bewerkte versie en laat de controle kijken of er voorwerpen zijn veranderd.
 * Afgekeurd: één tweede poging met de gevonden fouten erbij in de opdracht. Daarna de beste van de twee.
 * Lukt de controle zelf niet, dan telt de foto als goed (de controle mag de levering nooit tegenhouden).
 */
async function maakMetControle(origineel: Buffer, prompt: string, maak: (prompt: string) => Promise<Buffer>): Promise<Gecontroleerd> {
  const telDuidelijk = (v: Verandering[]) => v.filter((x) => x.ernst === "duidelijk").length;
  const eerste = await maak(prompt);
  const c1 = await controleerBewerking(origineel, eerste);
  const r1 = { buffer: eerste, controle: { goed: c1.goed, pogingen: 1, veranderingen: c1.veranderingen, duidelijk: telDuidelijk(c1.veranderingen), fout: c1.fout } };
  if (c1.goed) return r1;

  const tweede = await maak(prompt + herstelInstructie(c1.veranderingen)).catch((err) => {
    console.error("[verwerker] tweede poging mislukt:", err);
    return null;
  });
  if (!tweede) return r1;
  const c2 = await controleerBewerking(origineel, tweede);
  const r2 = { buffer: tweede, controle: { goed: c2.goed, pogingen: 2, veranderingen: c2.veranderingen, duidelijk: telDuidelijk(c2.veranderingen), fout: c2.fout } };
  return r2.controle.goed || r2.controle.duidelijk <= r1.controle.duidelijk ? r2 : { ...r1, controle: { ...r1.controle, pogingen: 2 } };
}

async function verwerkEenFoto(
  sessieId: string,
  bewerking: { id: string; volgnummer: number; origineel_pad: string },
  gebruikteUitzonderingen: Set<string>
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

  const analyse = await analyseMetClaude(sharpBuffer, gebruikteUitzonderingen);

  if (analyse.overgeslagen) {
    await admin
      .from("foto_bewerkingen")
      .update({
        status: "overgeslagen",
        overgeslagen_reden: analyse.overslaanReden,
        ruimte: analyse.ruimte,
        analyse_json: { overgeslagen: true, reden: analyse.overslaanReden },
        klaar_op: new Date().toISOString(),
      })
      .eq("id", bewerking.id);
    return;
  }

  // Twee versies tegelijk: GPT Image 2.6 (versie 1) en Nano Banana 3 (versie 2). De klant kiest op de resultaatpagina.
  // Elke versie gaat langs de automatische controle (zijn er voorwerpen veranderd?). Zo ja: één keer opnieuw maken.
  const { bewerkMetOpenAI } = await import("@/lib/foto-optimizer/openai-bewerking");
  const { bewerkMetNanoBanana, nanoBananaAan } = await import("@/lib/foto-optimizer/nano-banana");
  const [gpt, nano] = await Promise.allSettled([
    maakMetControle(sharpBuffer, analyse.editPrompt, (p) => bewerkMetOpenAI(sharpBuffer, p, isLandscape)),
    nanoBananaAan()
      ? maakMetControle(sharpBuffer, analyse.editPrompt, (p) => bewerkMetNanoBanana(sharpBuffer, p))
      : Promise.reject(new Error("FAL_KEY ontbreekt")),
  ]);
  if (gpt.status === "rejected") console.error(`[verwerker] GPT Image fout foto ${bewerking.volgnummer}:`, gpt.reason);
  if (nano.status === "rejected" && nanoBananaAan()) console.error(`[verwerker] Nano Banana fout foto ${bewerking.volgnummer}:`, nano.reason);

  const basis = `${sessieId}/${String(bewerking.volgnummer).padStart(3, "0")}`;
  let versies: { pad: string; buffer: Buffer; model: string; controle: Gecontroleerd["controle"] }[] = [];
  if (gpt.status === "fulfilled") versies.push({ pad: `${basis}_bewerkt.png`, buffer: gpt.value.buffer, model: "gpt", controle: gpt.value.controle });
  if (nano.status === "fulfilled") {
    // Nano Banana levert een grote PNG (2K, 6-8 MB). Als JPEG 95 is hij zo'n 5x kleiner, zonder zichtbaar verschil.
    const sharp = (await import("sharp")).default;
    const jpg = await sharp(nano.value.buffer).jpeg({ quality: 95, mozjpeg: true }).toBuffer().catch(() => null);
    versies.push({
      pad: jpg ? `${basis}_bewerkt_nb.jpg` : `${basis}_bewerkt_nb.png`,
      buffer: jpg ?? nano.value.buffer,
      model: "nano-banana",
      controle: nano.value.controle,
    });
  }
  // Goedgekeurde versies eerst. Als er minstens één goed is, laten we de afgekeurde weg:
  // de klant mag geen foto kunnen kiezen waarop de woning anders is dan in het echt.
  const goede = versies.filter((v) => v.controle.goed);
  const afgekeurd = versies.filter((v) => !v.controle.goed);
  versies = goede.length > 0 ? goede : afgekeurd.sort((a, b) => a.controle.duidelijk - b.controle.duidelijk);
  if (afgekeurd.length > 0) {
    console.warn(`[verwerker] Controle foto ${bewerking.volgnummer}: ${afgekeurd.map((v) => `${v.model} afgekeurd (${v.controle.veranderingen.map((x) => x.wat).join("; ")})`).join(" | ")}`);
  }
  const controle = Object.fromEntries(
    [...goede, ...afgekeurd].map((v) => [v.model, { goed: v.controle.goed, pogingen: v.controle.pogingen, veranderingen: v.controle.veranderingen, fout: v.controle.fout ?? null }])
  );
  const aiGelukt = versies.length > 0;
  // Beide AI's mislukt: dan alleen de Sharp-versie, zoals voorheen.
  if (!aiGelukt) versies.push({ pad: `${basis}_bewerkt.jpg`, buffer: sharpBuffer, model: "sharp", controle: { goed: true, pogingen: 0, veranderingen: [], duidelijk: 0 } });

  for (const v of versies) {
    const { error: uploadError } = await admin.storage
      .from("foto-bewerkt")
      .upload(v.pad, v.buffer, { contentType: v.pad.endsWith(".png") ? "image/png" : "image/jpeg", upsert: true });
    if (uploadError) throw new Error(`Upload bewerkt mislukt: ${uploadError.message}`);
  }
  const bewerktPad = versies[0].pad;
  const alternatief = versies[1] ?? null;

  console.log(`[verwerker] Upload OK foto ${bewerking.volgnummer}: ${versies.map((v) => v.model).join(" + ")}`);

  // Één gecombineerde update — minder kans op gedeeltelijk succes
  const { error: updateError } = await admin
    .from("foto_bewerkingen")
    .update({
      bewerkt_pad: bewerktPad,
      status: "klaar",
      ruimte: analyse.ruimte,
      analyse_json: {
        ruimte: analyse.ruimte,
        editPrompt: analyse.editPrompt,
        aiGelukt,
        // Gekozen versie staat in bewerkt_pad; de andere hier. Kiezen = deze twee omwisselen.
        model: versies[0].model,
        alternatief_pad: alternatief?.pad ?? null,
        alternatief_model: alternatief?.model ?? null,
        // Waarom er geen tweede versie is (zonder sleutels), zodat we dat in de database kunnen zien.
        alternatief_fout: nano.status === "rejected" ? String((nano.reason as Error)?.message ?? nano.reason).slice(0, 300) : null,
        // Uitslag van de automatische controle per model (ook van een weggelaten versie, voor diagnose).
        controle,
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

  const gebruikteUitzonderingen = new Set<string>();
  await Promise.all(
    bewerkingen.map(async (bewerking) => {
      try {
        await verwerkEenFoto(sessieId, bewerking, gebruikteUitzonderingen);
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
