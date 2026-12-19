// Tweede versie per foto: Nano Banana 3 (Google) via fal.ai. Zelfde prompt als GPT Image 2.6.
// Zonder FAL_KEY doet deze stap niets en krijgt de klant alleen de GPT-versie.

export const NANO_MODEL = "google/nano-banana-3/edit";

// trim(): een sleutel met een spatie of regeleinde erachter (bij plakken in Railway) werkt dan toch.
const falKey = () => (process.env.FAL_KEY ?? "").trim().replace(/^["']|["']$/g, "");

export const nanoBananaAan = () => falKey().length > 0;

export async function bewerkMetNanoBanana(imageBuffer: Buffer, editPrompt: string): Promise<Buffer> {
  const res = await fetch(`https://fal.run/${NANO_MODEL}`, {
    method: "POST",
    headers: { Authorization: `Key ${falKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt: editPrompt,
      image_urls: [`data:image/jpeg;base64,${imageBuffer.toString("base64")}`],
      resolution: "2K",
      output_format: "png",
      num_images: 1,
      aspect_ratio: "auto",
    }),
    signal: AbortSignal.timeout(180_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`fal ${res.status}: ${JSON.stringify(data).slice(0, 300)}`);
  const url: string | undefined = data?.images?.[0]?.url;
  if (!url) throw new Error("fal gaf geen afbeelding terug");
  const beeld = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!beeld.ok) throw new Error(`Afbeelding ophalen bij fal mislukt: ${beeld.status}`);
  return Buffer.from(await beeld.arrayBuffer());
}
