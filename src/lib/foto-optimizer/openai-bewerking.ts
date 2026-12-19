import OpenAI, { toFile } from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const FOTO_MODEL = "gpt-image-2.6-sunburst";

export async function bewerkMetOpenAI(
  imageBuffer: Buffer,
  editPrompt: string,
  isLandscape: boolean = true
): Promise<Buffer> {
  const imageFile = await toFile(imageBuffer, "photo.jpg", { type: "image/jpeg" });

  // gpt-image-1 bestaat niet meer bij OpenAI (gemerkt 19-12-2026). GPT Image 2.6 Sunburst kwam als beste uit
  // de vergelijkingstest van Jan Willem. size "auto" houdt de verhouding van de foto aan.
  void isLandscape;
  const response = await openai.images.edit({
    model: FOTO_MODEL,
    image: imageFile,
    prompt: editPrompt,
    n: 1,
    size: "auto",
    quality: "high",
  });

  const item = response.data?.[0];

  if (item?.b64_json) {
    return Buffer.from(item.b64_json, "base64");
  }

  if (item?.url) {
    const res = await fetch(item.url);
    return Buffer.from(await res.arrayBuffer());
  }

  throw new Error("OpenAI gaf geen afbeelding terug");
}
