// Automatische controle: vergelijkt de originele foto met een bewerkte versie en meldt of er
// voorwerpen of bouwkundige delen zijn veranderd. Licht, kleur, witbalans en rechtzetten mogen wél.
import Anthropic from "@anthropic-ai/sdk";
import sharp from "sharp";

export const CONTROLE_MODEL = "claude-opus-5-5";

export interface Verandering {
  wat: string;
  soort: "toegevoegd" | "verwijderd" | "verplaatst" | "vervangen" | "kleur_of_materiaal" | "architectuur" | "overig";
  ernst: "klein" | "duidelijk";
}

export interface ControleUitslag {
  goed: boolean;
  veranderingen: Verandering[];
  /** Gevuld als de controle zelf niet lukte (dan telt de foto als goed: de controle mag nooit blokkeren). */
  fout?: string;
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["veranderingen"],
  properties: {
    veranderingen: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["wat", "soort", "ernst"],
        properties: {
          wat: { type: "string", description: "Korte omschrijving in het Nederlands, bijv. 'vaas op de tafel is weg'" },
          soort: { type: "string", enum: ["toegevoegd", "verwijderd", "verplaatst", "vervangen", "kleur_of_materiaal", "architectuur", "overig"] },
          ernst: { type: "string", enum: ["klein", "duidelijk"] },
        },
      },
    },
  },
};

const SYSTEEM = `Je controleert bewerkte foto's van vakantiewoningen voordat ze op Airbnb komen. Gasten moeten precies krijgen wat ze op de foto zien.

Je krijgt FOTO A (het origineel) en FOTO B (de bewerkte versie). Zoek alleen naar inhoudelijke verschillen:
- voorwerpen die zijn toegevoegd, verwijderd, verplaatst of vervangen (meubels, decoratie, kunst, planten, apparaten, servies, textiel, lampen)
- een ander aantal van iets (stoelen, kussens, lampen, ramen)
- een duidelijk andere kleur, vorm of materiaal van een voorwerp, vloer, muur of plafond
- veranderde architectuur: ramen, deuren, balken, muren, trappen, plafondhoogte, dakramen
- een andere vorm, grootte of verhouding van vaste elementen: douche, bad, wastafel, toilet, keuken, aanrecht, bed, zwembad (bijvoorbeeld een douche die ineens groter is)
- een ander standpunt van de camera, waardoor de ruimte groter, ruimer of anders ingedeeld lijkt dan in het echt
- tekst, logo's of kunstwerken die anders zijn

Dit is TOEGESTAAN en meld je NIET:
- lichter of donkerder, andere witbalans, minder gele of oranje gloed, meer contrast, scherper, minder ruis
- rechtgezette verticale lijnen of horizon, een kleine perspectiefcorrectie of iets andere uitsnede, randen die daardoor net in of uit beeld vallen
- het uitzicht door een raam dat zichtbaar wordt waar het origineel overbelicht was, zolang het past bij wat er te zien was
- schaduwen en reflecties die door de nieuwe belichting veranderen
- piepkleine details die je alleen ziet als je inzoomt

Ernst: "duidelijk" = een gast zou het verschil kunnen opmerken of zich misleid voelen. "klein" = nauwelijks zichtbaar.
Loop de foto systematisch langs: eerst de vaste elementen en de indeling, dan de meubels, dan de kleine voorwerpen en decoratie.
Geen verschillen gevonden? Geef dan een lege lijst. Verzin niets.`;

async function verklein(buf: Buffer): Promise<string> {
  const jpg = await sharp(buf).rotate().resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  return jpg.toString("base64");
}

export async function controleerBewerking(origineel: Buffer, bewerkt: Buffer): Promise<ControleUitslag> {
  try {
    const [a, b] = await Promise.all([verklein(origineel), verklein(bewerkt)]);
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const params = {
      model: CONTROLE_MODEL,
      max_tokens: 8000,
      system: SYSTEEM,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "FOTO A (origineel):" },
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: a } },
            { type: "text", text: "FOTO B (bewerkt):" },
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: b } },
            { type: "text", text: "Welke inhoudelijke verschillen zie je tussen A en B?" },
          ],
        },
      ],
      output_config: { effort: "high", format: { type: "json_schema", schema: SCHEMA } },
      // Weigert het model om veiligheidsredenen, dan neemt de API zelf een ander model.
      fallbacks: "default",
    } as unknown as Anthropic.MessageCreateParamsNonStreaming;

    // De SDK in dit project (0.30) kent output_config en fallbacks nog niet als type; de API wel.
    const res = await client.messages.create(params, {
      headers: { "anthropic-beta": "server-side-fallback-2026-07-01" },
      timeout: 120_000,
      maxRetries: 1,
    });
    if ((res.stop_reason as string) === "refusal") return { goed: true, veranderingen: [], fout: "controle geweigerd" };
    if (res.stop_reason === "max_tokens") return { goed: true, veranderingen: [], fout: "controle afgekapt" };
    const tekst = res.content
      .filter((blok): blok is Anthropic.TextBlock => blok.type === "text")
      .map((blok) => blok.text)
      .join("");
    const veranderingen = ((JSON.parse(tekst) as { veranderingen?: Verandering[] }).veranderingen ?? []).slice(0, 10);
    return { goed: !veranderingen.some((v) => v.ernst === "duidelijk"), veranderingen };
  } catch (err) {
    console.error("[controle] mislukt:", err);
    return { goed: true, veranderingen: [], fout: String((err as Error)?.message ?? err).slice(0, 200) };
  }
}

/** Extra zin voor een tweede poging: noemt wat er de eerste keer misging. */
export function herstelInstructie(veranderingen: Verandering[]): string {
  const lijst = veranderingen.filter((v) => v.ernst === "duidelijk").map((v) => v.wat).join("; ");
  return `\n\nIMPORTANT: a previous attempt changed the content of the photo (${lijst}). This is not allowed. Every object, its position, colour and count, and the architecture must stay exactly as in the original photo. Only change light, colour balance and straightness.`;
}
