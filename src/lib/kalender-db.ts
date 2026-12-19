// Kalenderbewaking en wissels: database en samenstellen van het overzicht. Alleen op de server gebruiken.
// Boekingen worden niet opgeslagen; die komen elke keer live uit de iCal-links.
import { randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { beoordeelLidRij, haalLidRij } from "@/lib/leden";
import { basisUrl } from "@/lib/gastgidsen-db";
import { eigenWoning, haalWoningen } from "@/lib/woningen";
import { haalIcal } from "@/lib/ical-ophalen";
import {
  KALENDER_KANALEN, maakWissels, plusDagen, vandaagNL, voegSamen, zoekDubbeleBoekingen, zoekLosseNachten,
  type Bezetting, type DubbeleBoeking, type KalenderKanaal, type LosseNachten,
} from "@/lib/ical";

export const STANDAARD_CHECKLIST = [
  "Bedden opmaken met schoon beddengoed",
  "Handdoeken klaarleggen",
  "Badkamer en toilet schoonmaken",
  "Keuken, koelkast en vaatwasser nalopen",
  "Stofzuigen en dweilen",
  "Afval weggooien",
  "Controleren op schade of vergeten spullen",
];

export const HORIZON_DAGEN = 180; // zo ver vooruit zoeken we naar dubbele boekingen en losse nachten
export const WISSEL_DAGEN = 30; // zo ver vooruit staan de wissels in de lijst
const MAX_FEEDS_PER_WONING = 6;
const MAX_CHECKLIST = 20;
const TOKEN = /^[A-Za-z0-9_-]{24}$/;
const TIJD = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface InstellingRij {
  woning_id: string;
  user_id: string;
  email: string;
  min_nachten: number;
  incheck_tijd: string;
  uitcheck_tijd: string;
  checklist: string[];
  export_token: string;
  schoonmaak_token: string;
}

export interface FeedRij {
  id: string;
  woning_id: string;
  user_id: string;
  kanaal: KalenderKanaal;
  url: string;
  actief: boolean;
}

export interface FeedStatus {
  id: string;
  kanaal: KalenderKanaal;
  link: string; // ingekort, voor herkenning
  opgehaaldOp: string | null;
  fout: string | null;
  aantal: number;
}

export interface WisselMetStatus {
  woningId: string;
  woningNaam: string;
  datum: string;
  uitcheckTijd: string;
  incheckTijd: string;
  volgendeAankomst: string | null;
  zelfdeDag: boolean;
  kanalen: KalenderKanaal[];
  afgevinkt: string[];
  klaar: boolean;
}

export interface WoningOverzicht {
  id: string;
  naam: string;
  instellingen: { minNachten: number; incheckTijd: string; uitcheckTijd: string; checklist: string[] };
  feeds: FeedStatus[];
  compleet: boolean; // alle links gelukt (anders kunnen waarschuwingen ontbreken)
  komend: Bezetting[];
  dubbel: DubbeleBoeking[];
  losseNachten: LosseNachten[];
  wissels: WisselMetStatus[];
  exportLinks: Record<"alles" | KalenderKanaal, string>;
  schoonmaakLink: string;
}

const nieuwToken = () => randomBytes(18).toString("base64url");
const db = () => createAdminClient();

function kortLink(url: string): string {
  try {
    const u = new URL(url);
    return `${u.hostname}${u.pathname.length > 18 ? u.pathname.slice(0, 18) + "…" : u.pathname}`;
  } catch {
    return url.slice(0, 30);
  }
}

function schoonChecklist(lijst: unknown): string[] {
  if (!Array.isArray(lijst)) return [];
  return lijst.filter((x): x is string => typeof x === "string").map((x) => x.trim().slice(0, 120)).filter(Boolean).slice(0, MAX_CHECKLIST);
}

// ── Instellingen ───────────────────────────────────────────────────────────────

/** Haalt de instellingen van een woning op en maakt ze aan als ze er nog niet zijn. */
export async function zorgVoorInstellingen(userId: string, email: string, woningId: string): Promise<InstellingRij> {
  const { data } = await db().from("kalender_woningen").select("*").eq("woning_id", woningId).eq("user_id", userId).maybeSingle();
  if (data) return { ...(data as InstellingRij), checklist: schoonChecklist((data as InstellingRij).checklist) };
  const rij = {
    woning_id: woningId, user_id: userId, email: email.toLowerCase().trim(),
    min_nachten: 2, incheck_tijd: "15:00", uitcheck_tijd: "10:00",
    checklist: STANDAARD_CHECKLIST, export_token: nieuwToken(), schoonmaak_token: nieuwToken(),
  };
  const { data: nieuw, error } = await db().from("kalender_woningen").insert(rij).select().single();
  if (error || !nieuw) throw error ?? new Error("Instellingen opslaan mislukt");
  return nieuw as InstellingRij;
}

export async function werkInstellingenBij(
  userId: string, email: string, woningId: string,
  invoer: { minNachten?: unknown; incheckTijd?: unknown; uitcheckTijd?: unknown; checklist?: unknown },
): Promise<string | null> {
  if (!(await eigenWoning(userId, woningId))) return "Woning niet gevonden.";
  await zorgVoorInstellingen(userId, email, woningId);
  const wijziging: Record<string, unknown> = { bijgewerkt_op: new Date().toISOString() };
  if (invoer.minNachten !== undefined) {
    const n = Number(invoer.minNachten);
    if (!Number.isInteger(n) || n < 1 || n > 30) return "Kies een minimumverblijf van 1 tot 30 nachten.";
    wijziging.min_nachten = n;
  }
  for (const [veld, kolom] of [["incheckTijd", "incheck_tijd"], ["uitcheckTijd", "uitcheck_tijd"]] as const) {
    if (invoer[veld] === undefined) continue;
    if (typeof invoer[veld] !== "string" || !TIJD.test(invoer[veld] as string)) return "Gebruik een tijd als 15:00.";
    wijziging[kolom] = invoer[veld];
  }
  if (invoer.checklist !== undefined) wijziging.checklist = schoonChecklist(invoer.checklist);
  await db().from("kalender_woningen").update(wijziging).eq("woning_id", woningId).eq("user_id", userId);
  return null;
}

/** Nieuwe geheime code: de oude link werkt daarna niet meer. */
export async function vernieuwLink(userId: string, email: string, woningId: string, soort: "export" | "schoonmaak" | "schoonmaak-alles"): Promise<string | null> {
  if (soort === "schoonmaak-alles") {
    if (!(await zorgVoorHost(userId, email))) return "Deze link is nog niet beschikbaar.";
    await db().from("kalender_hosts").update({ schoonmaak_token: nieuwToken(), bijgewerkt_op: new Date().toISOString() }).eq("user_id", userId);
    return null;
  }
  if (!(await eigenWoning(userId, woningId))) return "Woning niet gevonden.";
  await zorgVoorInstellingen(userId, email, woningId);
  const kolom = soort === "export" ? "export_token" : "schoonmaak_token";
  await db().from("kalender_woningen").update({ [kolom]: nieuwToken(), bijgewerkt_op: new Date().toISOString() }).eq("woning_id", woningId).eq("user_id", userId);
  return null;
}

/**
 * Eén schoonmaaklink voor alle woningen van de host (als één schoonmaker alles doet).
 * Geeft null als de tabel kalender_hosts er (nog) niet is: dan valt alleen deze link weg.
 */
export async function zorgVoorHost(userId: string, email: string): Promise<string | null> {
  try {
    const { data, error } = await db().from("kalender_hosts").select("schoonmaak_token").eq("user_id", userId).maybeSingle();
    if (error) return null;
    if (data) return (data as { schoonmaak_token: string }).schoonmaak_token;
    const token = nieuwToken();
    const { error: fout } = await db().from("kalender_hosts").insert({ user_id: userId, email: email.toLowerCase().trim(), schoonmaak_token: token });
    return fout ? null : token;
  } catch {
    return null;
  }
}

// ── Feeds ──────────────────────────────────────────────────────────────────────

async function actieveFeeds(woningIds: string[]): Promise<FeedRij[]> {
  if (!woningIds.length) return [];
  const { data } = await db().from("kalender_feeds").select("*").in("woning_id", woningIds).eq("actief", true).order("aangemaakt_op", { ascending: true });
  return (data as FeedRij[] | null) ?? [];
}

export async function voegFeedToe(userId: string, email: string, woningId: string, kanaal: unknown, url: unknown): Promise<string | null> {
  if (!(await eigenWoning(userId, woningId))) return "Woning niet gevonden.";
  if (!KALENDER_KANALEN.includes(kanaal as KalenderKanaal)) return "Kies een kanaal.";
  if (typeof url !== "string" || !url.trim()) return "Plak de iCal-link.";
  const link = url.trim();
  const bestaand = await actieveFeeds([woningId]);
  if (bestaand.length >= MAX_FEEDS_PER_WONING) return `Maximaal ${MAX_FEEDS_PER_WONING} links per woning.`;
  if (bestaand.some((f) => f.url === link)) return "Deze link staat er al bij.";
  // Eerst proberen: zo weet de host meteen of de link klopt.
  const proef = await haalIcal(link, kanaal as KalenderKanaal, { vers: true });
  if (proef.items === null) return proef.fout || "Deze link werkt niet.";
  await zorgVoorInstellingen(userId, email, woningId);
  const { error } = await db().from("kalender_feeds").insert({ woning_id: woningId, user_id: userId, kanaal, url: link });
  if (error) return "Opslaan mislukt. Probeer het opnieuw.";
  return null;
}

/** Link weghalen: wordt uitgezet, niet verwijderd. */
export async function zetFeedUit(userId: string, feedId: unknown): Promise<string | null> {
  if (typeof feedId !== "string") return "Link niet gevonden.";
  const { data } = await db().from("kalender_feeds").select("id").eq("id", feedId).eq("user_id", userId).maybeSingle();
  if (!data) return "Link niet gevonden.";
  await db().from("kalender_feeds").update({ actief: false }).eq("id", feedId).eq("user_id", userId);
  return null;
}

// ── Samenstellen ───────────────────────────────────────────────────────────────

async function haalFeedsOp(feeds: FeedRij[], vers: boolean) {
  return Promise.all(feeds.map(async (f) => ({ feed: f, res: await haalIcal(f.url, f.kanaal, { vers }) })));
}

async function afvinkStatus(woningIds: string[], vanaf: string): Promise<Map<string, { afgevinkt: string[]; klaar: boolean }>> {
  const uit = new Map<string, { afgevinkt: string[]; klaar: boolean }>();
  if (!woningIds.length) return uit;
  const { data } = await db().from("schoonmaak_afvinken").select("woning_id, datum, afgevinkt, klaar").in("woning_id", woningIds).gte("datum", vanaf);
  for (const r of (data as { woning_id: string; datum: string; afgevinkt: unknown; klaar: boolean }[] | null) ?? []) {
    uit.set(`${r.woning_id}|${String(r.datum).slice(0, 10)}`, { afgevinkt: schoonChecklist(r.afgevinkt), klaar: !!r.klaar });
  }
  return uit;
}

function exportLinks(token: string): WoningOverzicht["exportLinks"] {
  const basis = `${basisUrl()}/api/kalender/export/${token}`;
  return {
    alles: basis,
    airbnb: `${basis}?zonder=airbnb`,
    booking: `${basis}?zonder=booking`,
    vrbo: `${basis}?zonder=vrbo`,
    anders: `${basis}?zonder=anders`,
  };
}

/** Het complete overzicht voor de host: alle woningen met links, waarschuwingen en wissels. */
export async function kalenderOverzicht(userId: string, email: string, opties: { vers?: boolean } = {}): Promise<{ woningen: WoningOverzicht[]; schoonmaakAlles: string | null }> {
  const { woningen } = await haalWoningen(userId);
  if (!woningen.length) return { woningen: [], schoonmaakAlles: null };
  const hostToken = woningen.length > 1 ? await zorgVoorHost(userId, email) : null;
  const ids = woningen.map((w) => w.id);
  const instellingen = await Promise.all(woningen.map((w) => zorgVoorInstellingen(userId, email, w.id)));
  const feeds = await actieveFeeds(ids);
  const opgehaald = await haalFeedsOp(feeds, !!opties.vers);
  const vandaag = vandaagNL();
  const afvinken = await afvinkStatus(ids, vandaag);

  const lijst = woningen.map((w, i) => {
    const inst = instellingen[i];
    const eigen = opgehaald.filter((o) => o.feed.woning_id === w.id);
    const bezet = voegSamen(eigen.filter((o) => o.res.items).map((o) => ({ kanaal: o.feed.kanaal, items: o.res.items! })));
    const tot = plusDagen(vandaag, HORIZON_DAGEN);
    const wissels = maakWissels(bezet, vandaag, plusDagen(vandaag, WISSEL_DAGEN)).map((x) => {
      const status = afvinken.get(`${w.id}|${x.datum}`);
      return {
        woningId: w.id, woningNaam: w.naam, datum: x.datum,
        uitcheckTijd: inst.uitcheck_tijd, incheckTijd: inst.incheck_tijd,
        volgendeAankomst: x.volgendeAankomst, zelfdeDag: x.zelfdeDag, kanalen: x.kanalen,
        afgevinkt: status?.afgevinkt ?? [], klaar: status?.klaar ?? false,
      };
    });
    return {
      id: w.id,
      naam: w.naam,
      instellingen: { minNachten: inst.min_nachten, incheckTijd: inst.incheck_tijd, uitcheckTijd: inst.uitcheck_tijd, checklist: schoonChecklist(inst.checklist) },
      feeds: eigen.map((o) => ({ id: o.feed.id, kanaal: o.feed.kanaal, link: kortLink(o.feed.url), opgehaaldOp: o.res.opgehaaldOp, fout: o.res.fout, aantal: o.res.items?.length ?? 0 })),
      compleet: eigen.every((o) => o.res.items !== null),
      komend: bezet.filter((b) => b.eind > vandaag && b.start < plusDagen(vandaag, 60)),
      dubbel: zoekDubbeleBoekingen(bezet, vandaag).filter((d) => d.vanaf < tot),
      losseNachten: zoekLosseNachten(bezet, inst.min_nachten, vandaag, tot),
      wissels,
      exportLinks: exportLinks(inst.export_token),
      schoonmaakLink: `${basisUrl()}/schoonmaak/${inst.schoonmaak_token}`,
    };
  });
  return { woningen: lijst, schoonmaakAlles: hostToken ? `${basisUrl()}/schoonmaak/${hostToken}` : null };
}

// ── Openbare links (export en schoonmaker) ──────────────────────────────────────

async function viaToken(kolom: "export_token" | "schoonmaak_token", token: string) {
  if (!TOKEN.test(token)) return null;
  const { data: inst } = await db().from("kalender_woningen").select("*").eq(kolom, token).maybeSingle();
  if (!inst) return null;
  const rij = inst as InstellingRij;
  // Alleen zolang de eigenaar lid is. Bij twijfel: niet tonen.
  let lid = false;
  try { lid = beoordeelLidRij(await haalLidRij(rij.email)) === "lid"; } catch { lid = false; }
  const { data: woning } = await db().from("woningen").select("id, naam, gearchiveerd").eq("id", rij.woning_id).maybeSingle();
  return { inst: { ...rij, checklist: schoonChecklist(rij.checklist) }, lid, woning: woning as { id: string; naam: string; gearchiveerd: boolean } | null };
}

/**
 * Export voor de kanalen. Lukt een link niet en is er geen recente versie, dan geven we een fout
 * in plaats van een onvolledige kalender: anders zou een kanaal data vrijgeven die eigenlijk bezet zijn.
 */
export async function exportKalender(token: string, zonder: KalenderKanaal | undefined):
  Promise<{ status: 200; ical: Bezetting[]; naam: string; sleutel: string } | { status: 403 | 404 | 503 }> {
  const gevonden = await viaToken("export_token", token);
  if (!gevonden || !gevonden.woning) return { status: 404 };
  if (!gevonden.lid) return { status: 403 };
  const feeds = (await actieveFeeds([gevonden.inst.woning_id])).filter((f) => f.kanaal !== zonder);
  const opgehaald = await haalFeedsOp(feeds, false);
  if (opgehaald.some((o) => o.res.items === null)) return { status: 503 };
  const bezet = voegSamen(opgehaald.map((o) => ({ kanaal: o.feed.kanaal, items: o.res.items! })));
  const vandaag = vandaagNL();
  return { status: 200, ical: bezet.filter((b) => b.eind >= plusDagen(vandaag, -7)), naam: gevonden.woning.naam, sleutel: token.slice(0, 8) };
}

export interface SchoonmaakOverzicht {
  titel: string; // woningnaam, of leeg bij alle woningen samen
  meerdere: boolean;
  woningen: { id: string; naam: string; checklist: string[] }[];
  wissels: WisselMetStatus[];
  compleet: boolean;
}

type Bereik = { lid: boolean; titel: string; meerdere: boolean; woningen: { id: string; naam: string; inst: InstellingRij }[] };

/** Zoekt bij een schoonmaakcode de woning(en): eerst een link per woning, anders de link voor alle woningen. */
async function schoonmaakBereik(token: string): Promise<Bereik | null> {
  if (!TOKEN.test(token)) return null;
  const perWoning = await viaToken("schoonmaak_token", token);
  if (perWoning) {
    if (!perWoning.woning || perWoning.woning.gearchiveerd) return null;
    return { lid: perWoning.lid, titel: perWoning.woning.naam, meerdere: false, woningen: [{ id: perWoning.woning.id, naam: perWoning.woning.naam, inst: perWoning.inst }] };
  }
  const { data: host, error } = await db().from("kalender_hosts").select("user_id, email").eq("schoonmaak_token", token).maybeSingle();
  if (error || !host) return null;
  const { user_id, email } = host as { user_id: string; email: string };
  let lid = false;
  try { lid = beoordeelLidRij(await haalLidRij(email)) === "lid"; } catch { lid = false; }
  const { woningen } = await haalWoningen(user_id);
  const inst = await Promise.all(woningen.map((w) => zorgVoorInstellingen(user_id, email, w.id)));
  return { lid, titel: "", meerdere: true, woningen: woningen.map((w, i) => ({ id: w.id, naam: w.naam, inst: inst[i] })) };
}

/** Wat de schoonmaker ziet: alleen woningnaam, datums, tijden en de checklist. Geen gastgegevens. */
export async function schoonmaakOverzicht(token: string): Promise<SchoonmaakOverzicht | "niet-gevonden" | "geen-lid"> {
  const bereik = await schoonmaakBereik(token);
  if (!bereik) return "niet-gevonden";
  if (!bereik.lid) return "geen-lid";
  const ids = bereik.woningen.map((w) => w.id);
  const opgehaald = await haalFeedsOp(await actieveFeeds(ids), false);
  const vandaag = vandaagNL();
  const afvinken = await afvinkStatus(ids, plusDagen(vandaag, -1));
  const wissels = bereik.woningen.flatMap((w) => {
    const eigen = opgehaald.filter((o) => o.feed.woning_id === w.id && o.res.items);
    const bezet = voegSamen(eigen.map((o) => ({ kanaal: o.feed.kanaal, items: o.res.items! })));
    return maakWissels(bezet, plusDagen(vandaag, -1), plusDagen(vandaag, 21)).map((x) => {
      const status = afvinken.get(`${w.id}|${x.datum}`);
      return {
        woningId: w.id, woningNaam: w.naam, datum: x.datum,
        uitcheckTijd: w.inst.uitcheck_tijd, incheckTijd: w.inst.incheck_tijd,
        volgendeAankomst: x.volgendeAankomst, zelfdeDag: x.zelfdeDag, kanalen: [],
        afgevinkt: status?.afgevinkt ?? [], klaar: status?.klaar ?? false,
      };
    });
  }).sort((a, b) => a.datum.localeCompare(b.datum) || a.woningNaam.localeCompare(b.woningNaam));
  return {
    titel: bereik.titel,
    meerdere: bereik.meerdere,
    woningen: bereik.woningen.map((w) => ({ id: w.id, naam: w.naam, checklist: schoonChecklist(w.inst.checklist) })),
    wissels,
    compleet: opgehaald.every((o) => o.res.items !== null),
  };
}

/** De schoonmaker vinkt af. Alleen voor wisseldagen van gisteren tot 3 weken vooruit, en alleen voor woningen achter deze link. */
export async function zetAfvinken(token: string, invoer: { woningId?: unknown; datum?: unknown; afgevinkt?: unknown; klaar?: unknown }): Promise<string | null> {
  const bereik = await schoonmaakBereik(token);
  if (!bereik || !bereik.lid) return "niet-gevonden";
  const woning = bereik.meerdere ? bereik.woningen.find((w) => w.id === invoer.woningId) : bereik.woningen[0];
  if (!woning) return "niet-gevonden";
  const datum = typeof invoer.datum === "string" && /^\d{4}-\d{2}-\d{2}$/.test(invoer.datum) ? invoer.datum : null;
  const vandaag = vandaagNL();
  if (!datum || datum < plusDagen(vandaag, -1) || datum > plusDagen(vandaag, 21)) return "datum";
  const toegestaan = new Set(schoonChecklist(woning.inst.checklist));
  const afgevinkt = schoonChecklist(invoer.afgevinkt).filter((x) => toegestaan.has(x));
  const rij = { woning_id: woning.id, datum, afgevinkt, klaar: invoer.klaar === true, bijgewerkt_op: new Date().toISOString() };
  const { data: bestaand } = await db().from("schoonmaak_afvinken").select("woning_id").eq("woning_id", woning.id).eq("datum", datum).maybeSingle();
  const { error } = bestaand
    ? await db().from("schoonmaak_afvinken").update({ afgevinkt: rij.afgevinkt, klaar: rij.klaar, bijgewerkt_op: rij.bijgewerkt_op }).eq("woning_id", woning.id).eq("datum", datum)
    : await db().from("schoonmaak_afvinken").insert(rij);
  return error ? "opslaan" : null;
}
