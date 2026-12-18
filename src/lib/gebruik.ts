// Gebruik van tools door leden vastleggen (meten + fair use) en optioneel taggen in ActiveCampaign.
// Fouten hier mogen een tool nooit blokkeren: alles wordt opgevangen en gelogd.
import { createAdminClient } from "@/lib/supabase/admin";
import { TOOLS_CONFIG, type ToolNaam } from "@/lib/tools-config";
import { tagInActiveCampaign } from "@/lib/activecampaign-tags";

export async function logGebruik(opts: { userId: string; email: string; tool: ToolNaam; woningId?: string | null }) {
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("gebruik_leden").insert({
      user_id: opts.userId,
      email: opts.email.toLowerCase().trim(),
      tool: opts.tool,
      woning_id: opts.woningId || null,
    });
    if (error) console.error("[gebruik] loggen mislukt:", error.message);
  } catch (err) {
    console.error("[gebruik] loggen mislukt:", err);
  }
  if (TOOLS_CONFIG.activeCampaign.tagsAan) {
    const tag = TOOLS_CONFIG.activeCampaign.tags[opts.tool];
    if (tag) tagInActiveCampaign(opts.email, tag).catch((err) => console.error("[gebruik] AC-tag mislukt:", err));
  }
}

/** Aantal keer gebruik deze kalendermaand, per woning (null = zonder woning). */
export async function gebruikDezeMaand(userId: string): Promise<{ totaal: number; perWoning: Record<string, number> }> {
  const begin = new Date();
  begin.setDate(1);
  begin.setHours(0, 0, 0, 0);
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("gebruik_leden")
    .select("woning_id")
    .eq("user_id", userId)
    .gte("datum", begin.toISOString());
  if (error || !data) return { totaal: 0, perWoning: {} };
  const perWoning: Record<string, number> = {};
  for (const r of data) if (r.woning_id) perWoning[r.woning_id] = (perWoning[r.woning_id] || 0) + 1;
  return { totaal: data.length, perWoning };
}

/** Vriendelijke melding als een woning deze maand boven de fair-use-grens zit (geen blokkade). */
export async function fairUseMelding(userId: string, woningId?: string | null): Promise<string | null> {
  if (!woningId) return null;
  const { perWoning } = await gebruikDezeMaand(userId);
  const grens = TOOLS_CONFIG.fairUse.perWoningPerMaand;
  if ((perWoning[woningId] || 0) <= grens) return null;
  return `Je hebt de tools deze maand al ${perWoning[woningId]} keer gebruikt voor deze woning. Dat mag, maar we houden het graag eerlijk voor alle leden: de afspraak is ongeveer ${grens} keer per woning per maand.`;
}

/** Logt gebruik als de ingelogde gebruiker lid is (voor tools die ook niet-leden gebruiken). */
export async function logAlsLid(tool: ToolNaam, woningId?: string | null): Promise<void> {
  try {
    const { haalLidStatus } = await import("@/lib/leden");
    const lid = await haalLidStatus();
    if (lid.status === "lid") await logGebruik({ userId: lid.userId, email: lid.email, tool, woningId });
  } catch (err) {
    console.error("[gebruik] lidcheck mislukt:", err);
  }
}
