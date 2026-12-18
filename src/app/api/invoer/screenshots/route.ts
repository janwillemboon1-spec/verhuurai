import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { TOOLS_CONFIG } from "@/lib/tools-config";
import { leesScreenshots, TOEGESTANE_TYPES, type Beeld, type BeeldType } from "@/lib/invoer/screenshots";

// Plan B: screenshots uitlezen. Niets wordt opgeslagen: de beelden bestaan alleen tijdens dit verzoek.
export async function POST(request: Request) {
  if (!TOOLS_CONFIG.invoer.screenshots) {
    return NextResponse.json({ error: "Screenshots uploaden staat uit" }, { status: 404 });
  }

  const ip = (request.headers.get("x-forwarded-for") || "onbekend").split(",")[0].trim();
  if (!checkRateLimit(`screenshots:${ip}`, TOOLS_CONFIG.screenshots.maxPerUur)) {
    return NextResponse.json({ error: "Je hebt het maximum aantal uploads voor dit uur bereikt. Probeer het later opnieuw." }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Ongeldige upload" }, { status: 400 });
  }

  const soort = form.get("soort") === "reviews" ? "reviews" : "tekst";
  const veldLabel = String(form.get("veld") || "").slice(0, 100);
  const bestanden = form.getAll("beelden").filter((b): b is File => typeof b !== "string");

  if (bestanden.length === 0) {
    return NextResponse.json({ error: "Kies minstens één screenshot" }, { status: 400 });
  }
  if (bestanden.length > TOOLS_CONFIG.screenshots.maxAantal) {
    return NextResponse.json({ error: `Maximaal ${TOOLS_CONFIG.screenshots.maxAantal} screenshots per keer` }, { status: 400 });
  }

  const beelden: Beeld[] = [];
  for (const b of bestanden) {
    if (!TOEGESTANE_TYPES.includes(b.type as BeeldType)) {
      return NextResponse.json({ error: "Alleen JPG, PNG, WEBP of GIF" }, { status: 400 });
    }
    if (b.size > TOOLS_CONFIG.screenshots.maxBytesPerBeeld) {
      return NextResponse.json({ error: "Eén van de screenshots is te groot (max 4 MB)" }, { status: 400 });
    }
    beelden.push({ data: Buffer.from(await b.arrayBuffer()).toString("base64"), mediaType: b.type as BeeldType });
  }

  try {
    const tekst = await leesScreenshots(beelden, soort, veldLabel);
    if (!tekst) {
      return NextResponse.json({ error: "Boni kon geen tekst vinden op deze screenshots." }, { status: 422 });
    }
    return NextResponse.json({ ok: true, tekst });
  } catch (err) {
    console.error("Screenshots uitlezen mislukt:", err);
    return NextResponse.json({ error: "Uitlezen mislukt. Probeer het opnieuw of plak de tekst." }, { status: 500 });
  }
}
