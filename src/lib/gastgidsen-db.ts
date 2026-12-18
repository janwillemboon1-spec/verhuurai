// Gastgidsen in de database (server). Alleen via de service role; elke functie controleert de eigenaar.
import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { createAdminClient } from "@/lib/supabase/admin";
import type { GidsInhoud } from "@/lib/gastgids";
import { beoordeelLidRij, haalLidRij } from "@/lib/leden";

export interface GidsRij {
  id: string;
  user_id: string;
  email: string;
  slug: string;
  woning_naam: string;
  inhoud: GidsInhoud;
  gearchiveerd: boolean;
  aangemaakt_op: string;
  bijgewerkt_op: string;
}

const KOLOMMEN = "id, user_id, email, slug, woning_naam, inhoud, gearchiveerd, aangemaakt_op, bijgewerkt_op";

/** Adres van de site zoals de bezoeker hem gebruikt (live: www.hostboni.com), zodat de QR-code altijd klopt. */
export function basisUrl(): string {
  try {
    const h = headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    if (host) {
      const proto = h.get("x-forwarded-proto") || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
      return `${proto.split(",")[0]}://${host}`;
    }
  } catch {
    // buiten een request
  }
  return "https://www.hostboni.com";
}

export const gidsUrl = (slug: string) => `${basisUrl()}/gids/${slug}`;
export const slugGeldig = (slug: string) => /^[A-Za-z0-9_-]{12}$/.test(slug);
const nieuweSlug = () => randomBytes(9).toString("base64url"); // 12 tekens, niet te raden

export async function eigenGidsen(userId: string) {
  const { data, error } = await createAdminClient()
    .from("gastgidsen")
    .select("id, slug, woning_naam, bijgewerkt_op")
    .eq("user_id", userId)
    .eq("gearchiveerd", false)
    .order("bijgewerkt_op", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function eigenGids(userId: string, id: string): Promise<GidsRij | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await createAdminClient()
    .from("gastgidsen")
    .select(KOLOMMEN)
    .eq("id", id)
    .eq("user_id", userId)
    .eq("gearchiveerd", false)
    .maybeSingle();
  return (data as GidsRij | null) ?? null;
}

/** Voor de openbare pagina: alleen gidsen die niet offline zijn gehaald (lidmaatschap: zie eigenaarIsLid). */
export async function publiekeGids(slug: string): Promise<GidsRij | null> {
  if (!slugGeldig(slug)) return null;
  const { data } = await createAdminClient()
    .from("gastgidsen")
    .select(KOLOMMEN)
    .eq("slug", slug)
    .eq("gearchiveerd", false)
    .maybeSingle();
  return (data as GidsRij | null) ?? null;
}

/**
 * Een gids is alleen zichtbaar voor gasten zolang de eigenaar lid is (besluit Jan Willem 18-12-2026).
 * Wordt hij weer lid, dan is de gids vanzelf terug; er wordt niets verwijderd. Bij twijfel: niet tonen.
 */
export async function eigenaarIsLid(gids: GidsRij): Promise<boolean> {
  try {
    return beoordeelLidRij(await haalLidRij(gids.email)) === "lid";
  } catch {
    return false;
  }
}

export async function maakGids(userId: string, email: string, inhoud: GidsInhoud): Promise<GidsRij> {
  const { data, error } = await createAdminClient()
    .from("gastgidsen")
    .insert({ user_id: userId, email: email.toLowerCase().trim(), slug: nieuweSlug(), woning_naam: inhoud.invoer.woningNaam.trim(), inhoud })
    .select(KOLOMMEN)
    .single();
  if (error) throw error;
  return data as GidsRij;
}

export async function werkGidsBij(userId: string, id: string, wijziging: { inhoud?: GidsInhoud; gearchiveerd?: boolean }) {
  const velden: Record<string, unknown> = { bijgewerkt_op: new Date().toISOString() };
  if (wijziging.inhoud) {
    velden.inhoud = wijziging.inhoud;
    velden.woning_naam = wijziging.inhoud.invoer.woningNaam.trim();
  }
  if (wijziging.gearchiveerd) velden.gearchiveerd = true;
  const { error } = await createAdminClient().from("gastgidsen").update(velden).eq("id", id).eq("user_id", userId);
  if (error) throw error;
}

export function qrSvg(slug: string): Promise<string> {
  return QRCode.toString(gidsUrl(slug), { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1B2B4B", light: "#ffffff" } });
}

export function qrPng(slug: string): Promise<Buffer> {
  return QRCode.toBuffer(gidsUrl(slug), { type: "png", width: 1024, margin: 2, errorCorrectionLevel: "M" });
}
