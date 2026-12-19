import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Bleef staan voor de trainingsroute; er is geen prompt-cache meer.
export function leegPromptCache() {}

export interface AnalyseResultaat {
  ruimte: string;
  overgeslagen: boolean;
  overslaanReden?: string;
  gebruikteUitzondering: string | null;
  editPrompt: string; // leeg bij automatische verwerking
}

// Prompt voor de beeldbewerking, getest in de vergelijkingstest van 19-12-2026 (Jan Willem koos deze opzet).
// Vervangt de lange prompt uit de database (foto_optimizer_config v4); de training past deze prompt niet meer aan.
export const FOTO_PROMPT = `Professional real estate retouch of THIS exact photograph. Keep every object, piece of furniture, artwork, appliance, window, door, wall and plant exactly as it is: same shape, size, position, colour and count. Do not add, remove, move, replace or restyle anything, and do not change the architecture. Only improve the photography: level horizon and straight vertical lines, bright natural daylight exposure, neutral white balance with clean whites (no yellow or orange cast), windows balanced so the outside view is visible, lifted shadows, crisp detail and low noise. The result must look like the same room photographed by a top real estate photographer with a full-frame camera. Photorealistic, not CGI, not a new image.`;

// Oude vaste correctieprompt (alleen nog gebruikt als startpunt door de trainingsroute)
export const FOTO_CORRECTIE_PROMPT = `REAL ESTATE PHOTO CORRECTION — professional post-processing only, not image generation.

Apply ONLY these technical corrections a professional photographer applies in Lightroom or Capture One:
- Orientation: straighten any tilt or rotation so the horizon is perfectly level
- Angle & perspective: correct keystone distortion so vertical lines are straight and walls do not converge
- Composition: if framing is awkward, apply a subtle crop to improve balance while keeping the room fully visible
- Exposure: correct if too dark or overexposed
- White balance: neutralize color casts (yellow, blue, green tints)
- Clarity and sharpness: slight increase for professional crispness
- Shadows/highlights: recover detail in dark or blown areas
- Noise reduction: reduce grain if visible

CRITICAL — DO NOT change any of these:
- Wall colors and textures (a grey wall stays grey, a white wall stays white)
- Furniture colors, materials, or positions
- Decorative items, artwork, or accessories
- Room layout, dimensions, or architecture
- Color temperature of existing light sources
- Any object: do not add, remove, or move anything

This is a PHOTOGRAPH CORRECTION. The output must look like the same photo taken with professional camera settings and edited by a professional real estate photographer. Same room, same furniture, same colors — just technically superior.`;

export async function analyseMetClaude(
  imageBuffer: Buffer,
  _gebruikteUitzonderingen: Set<string> = new Set()
): Promise<AnalyseResultaat> {
  const base64 = imageBuffer.toString("base64");

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 300,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: "image/jpeg", data: base64 },
          },
          {
            type: "text",
            text: `Analyseer deze vakantieverhuur foto. Geef ALLEEN geldig JSON terug (geen markdown, geen code blocks):

{
  "ruimte": "woonkamer|keuken|eetgedeelte|slaapkamer|badkamer|buitenruimte|exterieur|overig",
  "overgeslagen": false,
  "overslaanReden": null,
  "technischeObservatie": ""
}

Regels:
- Stel overgeslagen in op true ALLEEN als dit geen bruikbare ruimtefoto is. Geef overslaanReden in het Nederlands.
- Schrijf in technischeObservatie max 1 zin in het Engels over het meest opvallende technische gebrek van DEZE foto: bijv. "slightly underexposed" of "warm color cast" of "good exposure, minor sharpening needed". Geen aanhalingstekens gebruiken.`,
          },
        ],
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text.trim() : "";

  try {
    const clean = text.replace(/^```json?\n?/i, "").replace(/\n?```$/i, "").trim();
    const result = JSON.parse(clean);

    if (result.overgeslagen) {
      return {
        ruimte: "overig",
        editPrompt: "",
        overgeslagen: true,
        overslaanReden: result.overslaanReden || "Foto niet herkenbaar als ruimte",
        gebruikteUitzondering: null,
      };
    }

    // Vaste geteste prompt; Claude bepaalt alleen de ruimte en of de foto bruikbaar is.
    const editPrompt = FOTO_PROMPT;

    return {
      ruimte: result.ruimte || "overig",
      editPrompt,
      overgeslagen: false,
      gebruikteUitzondering: null,
    };
  } catch (err) {
    console.error("Claude analyse fout — standaard prompt gebruiken:", err);
    // Niet overslaan bij analysefout: gebruik standaard correctieprompt zodat de foto toch verwerkt wordt
    return {
      ruimte: "overig",
      editPrompt: FOTO_PROMPT,
      overgeslagen: false,
      gebruikteUitzondering: null,
    };
  }
}
