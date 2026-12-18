// Eén plek die bepaalt of iemand lid is.
// Regel: ingelogd (e-mailcode) + in community_leden + niet verlopen + toegang niet uitgezet.

export interface LidRij {
  email: string;
  tag: string | null;
  bron: string | null;
  verloopt_op: string | null;
  toegang_uit_op?: string | null;
  toegang_uit_reden?: string | null;
}

export type LidStatus =
  | { status: "lid"; email: string; userId: string; tag: string | null }
  | { status: "niet_ingelogd" }
  | { status: "geen_lid"; email: string }
  | { status: "verlopen"; email: string }
  | { status: "uitgezet"; email: string; reden: string | null };

/** Pure beoordeling van één rij; los testbaar. */
export function beoordeelLidRij(
  rij: LidRij | null,
  nu: Date = new Date()
): "lid" | "geen_lid" | "verlopen" | "uitgezet" {
  if (!rij) return "geen_lid";
  if (rij.toegang_uit_op && new Date(rij.toegang_uit_op) <= nu) return "uitgezet";
  if (rij.verloopt_op && new Date(rij.verloopt_op) < nu) return "verlopen";
  return "lid";
}

export const LID_KOLOMMEN = "email, tag, bron, verloopt_op, toegang_uit_op, toegang_uit_reden";

export function normaliseerEmail(email: string): string {
  return email.toLowerCase().trim();
}

/** Zoekt de rij in community_leden. Gebruikt de service role; alleen op de server aanroepen. */
export async function haalLidRij(email: string): Promise<LidRij | null> {
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("community_leden")
    .select(LID_KOLOMMEN)
    .eq("email", normaliseerEmail(email))
    .maybeSingle();
  if (error) throw error;
  return (data as LidRij | null) ?? null;
}

/** Status van de ingelogde gebruiker (uit de sessie-cookie). */
export async function haalLidStatus(): Promise<LidStatus> {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { status: "niet_ingelogd" };

  const email = normaliseerEmail(user.email);
  const rij = await haalLidRij(email);
  const oordeel = beoordeelLidRij(rij);
  if (oordeel === "lid") return { status: "lid", email, userId: user.id, tag: rij?.tag ?? null };
  if (oordeel === "uitgezet") return { status: "uitgezet", email, reden: rij?.toegang_uit_reden ?? null };
  return { status: oordeel, email };
}
