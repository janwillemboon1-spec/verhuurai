// Gedeeld voor de nieuwe ledentools (stap 3): schakelaars, ledencheck, AI-rem en AI-aanroep.
import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { TOOLS_CONFIG, type ToolNaam } from "@/lib/tools-config";
import { haalLidStatus } from "@/lib/leden";
import { createAdminClient } from "@/lib/supabase/admin";

export type LedenToolSleutel = "reviewAntwoord" | "gastgids" | "prijsplan" | "kalender";

export const ledenToolAan = (sleutel: LedenToolSleutel): boolean => TOOLS_CONFIG.ledenTools[sleutel] === true;

/** Tools die de AI aanroepen: die tellen mee voor de dagelijkse rem. */
const AI_TOOLS: ToolNaam[] = ["review-antwoord", "gastgids"];

type Lid = { userId: string; email: string };

/**
 * Voor API-routes van een ledentool. Geeft het lid terug, of een kant-en-klaar antwoord:
 * 404 als de tool uit staat, 401 niet ingelogd, 403 geen lid, 429 dagelijkse AI-rem bereikt.
 */
export async function vereisLedentool(
  sleutel: LedenToolSleutel,
  opties: { aiRem?: boolean } = {},
): Promise<{ lid: Lid } | { antwoord: NextResponse }> {
  if (!ledenToolAan(sleutel)) return { antwoord: NextResponse.json({ error: "Niet gevonden" }, { status: 404 }) };
  const status = await haalLidStatus();
  if (status.status === "niet_ingelogd") {
    return { antwoord: NextResponse.json({ error: "Log eerst in.", inloggen: true }, { status: 401 }) };
  }
  if (status.status !== "lid") {
    return { antwoord: NextResponse.json({ error: "Deze tool is alleen voor leden van de Superhost Community.", alleenLeden: true }, { status: 403 }) };
  }
  const lid = { userId: status.userId, email: status.email };
  if (opties.aiRem && (await aiAanvragenVandaag(lid.userId)) >= TOOLS_CONFIG.ledenTools.maxAiPerDag) {
    return {
      antwoord: NextResponse.json(
        { error: `Je hebt vandaag al ${TOOLS_CONFIG.ledenTools.maxAiPerDag} keer een AI-tool gebruikt. Morgen kan het weer. Zo houden we het eerlijk voor alle leden.` },
        { status: 429 },
      ),
    };
  }
  return { lid };
}

/** Aantal AI-aanvragen van dit lid vandaag (nieuwe ledentools). Bij een fout: 0, nooit blokkeren. */
export async function aiAanvragenVandaag(userId: string): Promise<number> {
  try {
    const begin = new Date();
    begin.setHours(0, 0, 0, 0);
    const { count, error } = await createAdminClient()
      .from("gebruik_leden")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("tool", AI_TOOLS)
      .gte("datum", begin.toISOString());
    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

export class AiWeigering extends Error {}

/**
 * Vraagt de AI om een antwoord in een vast JSON-formaat (structured outputs).
 * Het schema moet overal `additionalProperties: false` en een volledige `required` hebben.
 * De SDK in dit project (0.30) kent `output_config` en `fallbacks` nog niet als type; de API wel.
 */
export async function vraagAiJson<T>(opts: {
  system: string;
  gebruiker: string;
  schema: Record<string, unknown>;
  maxTokens?: number;
  inspanning?: "low" | "medium" | "high";
}): Promise<T> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const params = {
    model: TOOLS_CONFIG.ledenTools.model,
    max_tokens: opts.maxTokens ?? 8000,
    system: opts.system,
    messages: [{ role: "user", content: opts.gebruiker }],
    output_config: { effort: opts.inspanning ?? "medium", format: { type: "json_schema", schema: opts.schema } },
    // Weigert het model om veiligheidsredenen, dan neemt de API zelf een ander model.
    fallbacks: "default",
  } as unknown as Anthropic.MessageCreateParamsNonStreaming;

  const res = await client.messages.create(params, {
    headers: { "anthropic-beta": "server-side-fallback-2026-07-01" },
  });

  if ((res.stop_reason as string) === "refusal") throw new AiWeigering("De AI wilde deze tekst niet verwerken.");
  if (res.stop_reason === "max_tokens") throw new Error("Antwoord van de AI was te lang en is afgekapt.");
  const tekst = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  return JSON.parse(tekst) as T;
}
