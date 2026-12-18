import { createAdminClient } from "@/lib/supabase/admin";
import { LID_KOLOMMEN, type LidRij } from "@/lib/leden";
import { maakSyncPlan } from "@/lib/sync-plan";

const AC_BASE = "https://boonvakantieverhuur.api-us1.com/api/3";
const TAGS_GEZOCHT = ["Founding member", "Member"];

async function acFetch(path: string) {
  const res = await fetch(`${AC_BASE}${path}`, {
    headers: { "Api-Token": process.env.ACTIVECAMPAIGN_API_KEY! },
  });
  if (!res.ok) throw new Error(`ActiveCampaign API fout: ${res.status}`);
  return res.json();
}

async function haalTagIds(): Promise<{ id: string; naam: string }[]> {
  const data = await acFetch("/tags?limit=100");
  return (data.tags || [])
    .filter((t: any) => TAGS_GEZOCHT.includes(t.tag))
    .map((t: any) => ({ id: t.id, naam: t.tag }));
}

async function haalContactenMetTag(tagId: string): Promise<string[]> {
  const emails: string[] = [];
  let offset = 0;
  while (true) {
    const data = await acFetch(`/contacts?tagid=${tagId}&limit=100&offset=${offset}`);
    const contacts: any[] = data.contacts || [];
    contacts.forEach((c) => { if (c.email) emails.push(c.email.toLowerCase().trim()); });
    if (contacts.length < 100) break;
    offset += 100;
  }
  return emails;
}

async function haalAlleLeden(admin: ReturnType<typeof createAdminClient>): Promise<LidRij[]> {
  const rijen: LidRij[] = [];
  for (let van = 0; ; van += 1000) {
    const { data, error } = await admin
      .from("community_leden")
      .select(LID_KOLOMMEN)
      .range(van, van + 999);
    if (error) throw error;
    rijen.push(...((data as LidRij[]) || []));
    if (!data || data.length < 1000) break;
  }
  return rijen;
}

function inStukken<T>(lijst: T[], grootte = 200): T[][] {
  const stukken: T[][] = [];
  for (let i = 0; i < lijst.length; i += grootte) stukken.push(lijst.slice(i, i + grootte));
  return stukken;
}

export interface SyncResultaat {
  gesynchroniseerd: number;
  uitgezet: number;
  weerAangezet: number;
  waarschuwing: string | null;
}

export async function syncCommunityLeden(): Promise<SyncResultaat> {
  // Als ActiveCampaign faalt, gooit dit een fout en verandert er niets.
  const tagIds = await haalTagIds();
  if (tagIds.length === 0) {
    return { gesynchroniseerd: 0, uitgezet: 0, weerAangezet: 0, waarschuwing: "Geen ledentags gevonden in MailBlue" };
  }

  const emailMap: Record<string, string> = {};
  for (const { id, naam } of tagIds) {
    const emails = await haalContactenMetTag(id);
    for (const email of emails) {
      if (!emailMap[email] || naam === "Founding member") emailMap[email] = naam;
    }
  }

  const admin = createAdminClient();
  const nu = new Date().toISOString();
  const bestaand = await haalAlleLeden(admin);
  const plan = maakSyncPlan(bestaand, emailMap, tagIds.length === TAGS_GEZOCHT.length, nu);

  // Zelfde kolommen als altijd, zodat andere velden (verloopt_op, toegang_uit_op) niet overschreven worden.
  for (const stuk of inStukken(plan.upserts, 500)) {
    const { error } = await admin.from("community_leden").upsert(stuk, { onConflict: "email" });
    if (error) throw error;
  }

  for (const stuk of inStukken(plan.handmatigNaarMailblue)) {
    const { error } = await admin.from("community_leden").update({ verloopt_op: null }).in("email", stuk);
    if (error) throw error;
  }

  for (const stuk of inStukken(plan.aanzetten)) {
    const { error } = await admin
      .from("community_leden")
      .update({ toegang_uit_op: null, toegang_uit_reden: null })
      .in("email", stuk);
    if (error) throw error;
  }

  // Niets verwijderen: alleen toegang uitzetten.
  for (const stuk of inStukken(plan.uitzetten)) {
    const { error } = await admin
      .from("community_leden")
      .update({ toegang_uit_op: nu, toegang_uit_reden: "tag_weg" })
      .in("email", stuk);
    if (error) throw error;
  }

  if (plan.uitzettenOvergeslagen) {
    console.warn("[Community sync] Uitzetten overgeslagen:", plan.uitzettenOvergeslagen);
  }

  return {
    gesynchroniseerd: plan.upserts.length,
    uitgezet: plan.uitzetten.length,
    weerAangezet: plan.aanzetten.length,
    waarschuwing: plan.uitzettenOvergeslagen,
  };
}
