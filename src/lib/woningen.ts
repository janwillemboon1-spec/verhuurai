// Woningen en metingen in de database. Alleen op de server gebruiken.
import { createAdminClient } from "@/lib/supabase/admin";
import { scoreUitRapport, type MeetType, type Meting } from "@/lib/woning-scores";
import { KANALEN } from "@/lib/tools-config";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Woning {
  id: string;
  user_id: string;
  naam: string;
  kanaal: string;
  url: string | null;
  gearchiveerd: boolean;
  aangemaakt_op: string;
}

export async function haalWoningen(userId: string): Promise<{ woningen: Woning[]; metingen: Meting[] }> {
  const admin = createAdminClient();
  const { data: woningen, error } = await admin
    .from("woningen")
    .select("*")
    .eq("user_id", userId)
    .eq("gearchiveerd", false)
    .order("aangemaakt_op", { ascending: true });
  if (error) throw error;
  if (!woningen?.length) return { woningen: [], metingen: [] };
  const { data: metingen } = await admin
    .from("metingen")
    .select("id, woning_id, type, score, rapport_tabel, rapport_id, gemeten_op")
    .in("woning_id", woningen.map((w) => w.id))
    .order("gemeten_op", { ascending: false });
  return { woningen: woningen as Woning[], metingen: (metingen as Meting[]) || [] };
}

export async function maakWoning(userId: string, invoer: { naam?: unknown; kanaal?: unknown; url?: unknown }): Promise<Woning> {
  const naam = typeof invoer.naam === "string" ? invoer.naam.trim().slice(0, 100) : "";
  if (!naam) throw new Error("Geef je woning een naam");
  const kanaal = KANALEN.some((k) => k.waarde === invoer.kanaal) ? (invoer.kanaal as string) : "airbnb";
  const url = typeof invoer.url === "string" && /^https?:\/\//.test(invoer.url.trim()) ? invoer.url.trim().slice(0, 500) : null;
  const admin = createAdminClient();
  const { data, error } = await admin.from("woningen").insert({ user_id: userId, naam, kanaal, url }).select().single();
  if (error || !data) throw error ?? new Error("Woning opslaan mislukt");
  return data as Woning;
}

/** Geeft de woning terug als hij van deze gebruiker is, anders null. */
export async function eigenWoning(userId: string, woningId: unknown): Promise<Woning | null> {
  if (typeof woningId !== "string" || !UUID.test(woningId)) return null;
  const admin = createAdminClient();
  const { data } = await admin.from("woningen").select("*").eq("id", woningId).eq("user_id", userId).maybeSingle();
  return (data as Woning | null) ?? null;
}

/** Legt een meting vast. Faalt stil: een rapport mag nooit mislukken door het dashboard. */
export async function registreerMeting(opts: {
  woningId: string;
  userId: string;
  type: MeetType;
  rapportJson?: unknown;
  rapportTabel: string;
  rapportId?: string | null;
}) {
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("metingen").insert({
      woning_id: opts.woningId,
      user_id: opts.userId,
      type: opts.type,
      score: scoreUitRapport(opts.type, opts.rapportJson),
      rapport_tabel: opts.rapportTabel,
      rapport_id: opts.rapportId || null,
    });
    if (error) console.error("[metingen] opslaan mislukt:", error.message);
  } catch (err) {
    console.error("[metingen] opslaan mislukt:", err);
  }
}
