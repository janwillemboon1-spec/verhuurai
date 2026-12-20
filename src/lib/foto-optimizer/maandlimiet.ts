// Maandgrens voor de Photo Optimizer: een lid mag per kalendermaand een vast aantal foto's laten bewerken.
// Daarboven: contact opnemen met Jan Willem.
import { createAdminClient } from "@/lib/supabase/admin";
import { verifieerCommunityToken } from "@/lib/community-tokens";
import { TOOLS_CONFIG } from "@/lib/tools-config";

export const FOTOS_PER_MAAND = TOOLS_CONFIG.fotoOptimizer.fotosPerLidPerMaand;
export const CONTACT_EMAIL = TOOLS_CONFIG.fotoOptimizer.contactEmail;

/** Lid achter een geldig ledentoken (lidmaatschap opnieuw gecontroleerd), anders null. */
export async function lidUitToken(token: unknown): Promise<{ email: string; userId: string } | null> {
  const email = await verifieerCommunityToken(token);
  if (!email) return null;
  const admin = createAdminClient();
  const { data } = await admin.from("community_toegang").select("user_id").eq("token", token as string).maybeSingle();
  return data?.user_id ? { email, userId: data.user_id as string } : null;
}

/** Foto's die dit lid deze kalendermaand al heeft laten bewerken (afgebroken uploads tellen niet). */
export async function fotosDezeMaand(userId: string, behalveSessie?: string): Promise<number> {
  const begin = new Date();
  begin.setUTCDate(1);
  begin.setUTCHours(0, 0, 0, 0);
  const admin = createAdminClient();
  let q = admin
    .from("foto_sessies")
    .select("id, aantal_fotos")
    .eq("user_id", userId)
    .in("status", ["betaald", "verwerking", "klaar"])
    .gte("aangemaakt_op", begin.toISOString());
  if (behalveSessie) q = q.neq("id", behalveSessie);
  const { data, error } = await q;
  if (error) throw new Error("Maandtegoed ophalen mislukt: " + error.message);
  return (data || []).reduce((som, r) => som + (r.aantal_fotos || 0), 0);
}

export function tegoed(gebruikt: number) {
  return { max: FOTOS_PER_MAAND, gebruikt, over: Math.max(0, FOTOS_PER_MAAND - gebruikt) };
}

export function limietMelding(over: number): string {
  const begin = over > 0
    ? `Je kunt deze maand nog ${over} foto${over === 1 ? "" : "'s"} laten bewerken`
    : "Je hebt deze maand al je foto's laten bewerken";
  return `${begin} (maximaal ${FOTOS_PER_MAAND} per maand). Wil je meer foto's laten bewerken? Neem contact op met Jan Willem via ${CONTACT_EMAIL}.`;
}
