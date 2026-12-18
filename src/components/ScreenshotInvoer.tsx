"use client";

import { useRef, useState } from "react";
import { TOOLS_CONFIG } from "@/lib/tools-config";

// Plan B: screenshots laten uitlezen. Verkleint de beelden eerst in de browser,
// stuurt ze één keer naar de server en geeft de uitgelezen tekst terug. Niets wordt bewaard.

const MAX_ZIJDE = 1600;

async function verklein(bestand: File): Promise<Blob> {
  const bitmap = await createImageBitmap(bestand);
  const schaal = Math.min(1, MAX_ZIJDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * schaal);
  canvas.height = Math.round(bitmap.height * schaal);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Verkleinen mislukt"))), "image/jpeg", 0.85)
  );
}

export function ScreenshotInvoer({
  soort,
  veldLabel,
  onTekst,
  titel,
}: {
  soort: "reviews" | "tekst";
  veldLabel?: string;
  onTekst: (tekst: string) => void;
  titel?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [klaar, setKlaar] = useState(false);

  if (!TOOLS_CONFIG.invoer.screenshots) return null;
  const max = TOOLS_CONFIG.screenshots.maxAantal;

  const verwerk = async (lijst: FileList | null) => {
    if (!lijst || lijst.length === 0) return;
    setFout(null);
    setKlaar(false);
    if (lijst.length > max) {
      setFout(`Kies maximaal ${max} screenshots per keer.`);
      return;
    }
    setBezig(true);
    try {
      const form = new FormData();
      form.append("soort", soort);
      if (veldLabel) form.append("veld", veldLabel);
      for (const bestand of Array.from(lijst)) {
        form.append("beelden", await verklein(bestand), "screenshot.jpg");
      }
      const res = await fetch("/api/invoer/screenshots", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok || !data.tekst) throw new Error(data.error || "Uitlezen mislukt.");
      onTekst(data.tekst);
      setKlaar(true);
    } catch (err: any) {
      setFout(err?.message || "Uitlezen mislukt. Plak de tekst zelf.");
    } finally {
      setBezig(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="rounded-xl border border-dashed border-border p-3 space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-sm text-text-secondary">
          {titel || (soort === "reviews" ? "Of upload screenshots van je reviews" : "Of upload een screenshot van deze tekst")}
        </p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={bezig}
          className={`btn-secondary text-sm py-1.5 shrink-0 ${bezig ? "opacity-60 cursor-not-allowed" : ""}`}
        >
          {bezig ? "Boni leest mee..." : "Screenshots kiezen"}
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(e) => verwerk(e.target.files)}
      />
      {fout && <p className="text-xs text-danger">{fout}</p>}
      {klaar && <p className="text-xs text-success">Gelukt. Controleer de tekst en vul aan waar nodig.</p>}
      <p className="text-xs text-text-secondary">
        Maximaal {max} beelden. We bewaren je screenshots niet: ze worden alleen uitgelezen.
      </p>
    </div>
  );
}
