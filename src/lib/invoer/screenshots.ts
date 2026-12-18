// Plan B: screenshots laten uitlezen door Claude.
// De beelden gaan alleen in het geheugen mee naar de AI en worden nergens opgeslagen.
import Anthropic from "@anthropic-ai/sdk";

export type ScreenshotSoort = "reviews" | "tekst";
export type BeeldType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export interface Beeld {
  data: string; // base64
  mediaType: BeeldType;
}

export const TOEGESTANE_TYPES: BeeldType[] = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function bouwScreenshotPrompt(soort: ScreenshotSoort, veldLabel?: string): string {
  if (soort === "reviews") {
    return `Dit zijn screenshots van gastenreviews van een vakantiewoning (Airbnb, Booking.com of een ander kanaal).
Schrijf ALLE reviews die je ziet letterlijk over, in de oorspronkelijke taal. Verzin niets en vat niets samen.

Regels:
- Eén review per blok, gescheiden door een lege regel.
- Begin elk blok met: "Datum: <datum zoals zichtbaar, of 'onbekend'> | Score: <score zoals zichtbaar, of 'onbekend'>"
- Daarna de reviewtekst. Staat er een reactie van de host onder, zet die erachter als "Reactie host: ...".
- Laat namen en foto's van gasten weg (schrijf "Gast" als een naam in de tekst staat).
- Dezelfde review op twee screenshots: maar één keer overnemen.
- Staan er geen reviews op de beelden, antwoord dan alleen: GEEN_TEKST`;
  }
  return `Dit zijn screenshots van een advertentie van een vakantiewoning (Airbnb, Booking.com of een ander kanaal).
Neem de tekst over die hoort bij: "${veldLabel || "de advertentietekst"}".
Schrijf letterlijk over, in de oorspronkelijke taal. Verzin niets, vat niets samen en voeg niets toe.
Laat menuknoppen, prijzen van het platform en andere schermtekst weg.
Staat die tekst niet op de beelden, antwoord dan alleen: GEEN_TEKST`;
}

export async function leesScreenshots(
  beelden: Beeld[],
  soort: ScreenshotSoort,
  veldLabel?: string
): Promise<string | null> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4000,
    messages: [{
      role: "user",
      content: [
        ...beelden.map((b) => ({
          type: "image" as const,
          source: { type: "base64" as const, media_type: b.mediaType, data: b.data },
        })),
        { type: "text" as const, text: bouwScreenshotPrompt(soort, veldLabel) },
      ],
    }],
  });
  const tekst = message.content
    .filter((c) => c.type === "text")
    .map((c) => (c as { text: string }).text)
    .join("\n")
    .trim();
  if (!tekst || tekst === "GEEN_TEKST") return null;
  return tekst;
}
