// Ledentoken, opgeslagen in de database (tabel community_toegang), zodat het een herstart overleeft.
// Wordt alleen uitgegeven aan een ingelogde gebruiker die lid is (zie /api/community/verifieer).
// Bij elke controle wordt het lidmaatschap opnieuw gecheckt: wie opzegt of gepauzeerd wordt,
// verliest direct ook zijn lopende token.
import { createAdminClient } from "@/lib/supabase/admin";
import { beoordeelLidRij, haalLidRij, normaliseerEmail } from "@/lib/leden";
import { TOOLS_CONFIG } from "@/lib/tools-config";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function maakCommunityToken(email: string, userId: string): Promise<string> {
  const admin = createAdminClient();
  const verloopt = new Date(Date.now() + TOOLS_CONFIG.leden.tokenGeldigUren * 60 * 60 * 1000);
  const { data, error } = await admin
    .from("community_toegang")
    .insert({ email: normaliseerEmail(email), user_id: userId, verloopt_op: verloopt.toISOString() })
    .select("token")
    .single();
  if (error || !data) throw error ?? new Error("Token aanmaken mislukt");
  return data.token as string;
}

/** Geeft het e-mailadres terug als het token geldig is én de eigenaar nog lid is, anders null. */
export async function verifieerCommunityToken(token: unknown): Promise<string | null> {
  if (typeof token !== "string" || !UUID.test(token)) return null;
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("community_toegang")
      .select("email, verloopt_op")
      .eq("token", token)
      .maybeSingle();
    if (!data || new Date(data.verloopt_op) < new Date()) return null;
    const rij = await haalLidRij(data.email);
    return beoordeelLidRij(rij) === "lid" ? data.email : null;
  } catch (err) {
    console.error("Community token controle mislukt:", err);
    return null;
  }
}
