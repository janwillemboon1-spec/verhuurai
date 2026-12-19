// Foto's van een Airbnb-advertentie ophalen (plan A van de Photo Optimizer; uploaden is plan B).
// Eerst de openbare Airbnb-pagina zelf (gratis). Lukt dat niet, dan Apify (± $0,005 per advertentie).
// Alleen op de server gebruiken.

export const AIRBNB_FOTO_MAX = 40;

export interface AirbnbFoto {
  /** Origineel-adres bij Airbnb (zonder formaat). Alleen a0.muscache.com/im/pictures/... */
  url: string;
  breedte: number | null;
  bijschrift: string | null;
}

export interface AirbnbAdvertentie {
  roomId: string;
  titel: string | null;
  fotos: AirbnbFoto[];
  bron: "pagina" | "apify";
}

export class AirbnbFout extends Error {}

const BROWSER_HEADERS: Record<string, string> = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Cache-Control": "no-cache",
};

/** airbnb.nl, airbnb.com, airbnb.co.uk, airbnb.com.au, m.airbnb.com, ... en de deellinks van abnb.me */
function isAirbnbHost(host: string): boolean {
  return /(^|\.)airbnb\.[a-z]{2,3}(\.[a-z]{2})?$/i.test(host) || /(^|\.)abnb\.me$/i.test(host);
}

function roomIdUitTekst(tekst: string): string | null {
  return tekst.match(/\/rooms\/(?:plus\/|luxury\/)?(\d{4,25})/)?.[1] ?? null;
}

/** Zoekt het advertentienummer. Korte links (abnb.me, /h/naam, /slink/...) worden eerst gevolgd. */
export async function vindRoomId(invoer: string): Promise<string> {
  let url: URL;
  try {
    url = new URL(invoer.trim().startsWith("http") ? invoer.trim() : `https://${invoer.trim()}`);
  } catch {
    throw new AirbnbFout("Dit is geen geldige link. Plak de link van je Airbnb-advertentie.");
  }
  if (!isAirbnbHost(url.hostname)) throw new AirbnbFout("Dit is geen Airbnb-link. Voor andere sites kun je je foto's zelf uploaden.");

  const direct = roomIdUitTekst(url.pathname);
  if (direct) return direct;

  // Korte of mooie link: volgen en in het eindadres of de pagina naar /rooms/<nummer> zoeken.
  try {
    const res = await fetch(url.toString(), { headers: BROWSER_HEADERS, redirect: "follow", signal: AbortSignal.timeout(20_000) });
    const id = roomIdUitTekst(new URL(res.url).pathname) ?? roomIdUitTekst((await res.text()).slice(0, 400_000));
    if (id) return id;
  } catch {
    // valt door naar de melding hieronder
  }
  throw new AirbnbFout("In deze link staat geen Airbnb-advertentie. Open je advertentie op Airbnb en kopieer de link uit de adresbalk.");
}

export const isFotoUrl = (u: unknown): u is string =>
  typeof u === "string" && /^https:\/\/a0\.muscache\.com\/im\/pictures\//.test(u) && !/platform-assets|PlatformAssets|\/user\//i.test(u);

const tekst = (x: any): string | null =>
  x?.localizedStringWithTranslationPreference ?? x?.localizedString ?? x?.source ?? null;

/** Alle pdpPresentation-blokken (titel + foto's in advertentievolgorde). De pagina heeft er soms meerdere. */
function vindPresentaties(o: any, uit: any[] = [], diepte = 0): any[] {
  if (!o || typeof o !== "object" || diepte > 25) return uit;
  if (o.pdpPresentation && typeof o.pdpPresentation === "object") uit.push(o.pdpPresentation);
  for (const v of Array.isArray(o) ? o : Object.values(o)) vindPresentaties(v, uit, diepte + 1);
  return uit;
}

async function viaPagina(roomId: string): Promise<AirbnbAdvertentie | null> {
  const res = await fetch(`https://www.airbnb.com/rooms/${roomId}`, { headers: BROWSER_HEADERS, signal: AbortSignal.timeout(25_000) });
  if (res.status === 404 || res.status === 410) {
    throw new AirbnbFout("Deze advertentie bestaat niet (meer) of staat offline. Controleer de link, of upload je foto's zelf.");
  }
  if (!res.ok) return null;
  const html = await res.text();

  // Alle pdpPresentation-blokken uit alle JSON-scripts van de pagina verzamelen.
  const lijst: any[] = [];
  for (const m of Array.from(html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g))) {
    if (!m[1].includes("pdpPresentation")) continue;
    try {
      vindPresentaties(JSON.parse(m[1]), lijst);
    } catch {
      // onleesbaar script overslaan
    }
  }

  // Breedte en bijschrift per foto uit alle blokken; de volgorde uit het blok met de meeste foto's.
  const info = new Map<string, { breedte: number | null; bijschrift: string | null }>();
  for (const pp of lijst) {
    for (const e of pp?.heroMedia?.edges ?? []) {
      const img = e?.node?.image;
      if (!isFotoUrl(img?.uri)) continue;
      const oud = info.get(img.uri);
      info.set(img.uri, {
        breedte: oud?.breedte ?? (typeof img.assetMetadata?.originalWidth === "number" ? img.assetMetadata.originalWidth : null),
        bijschrift: oud?.bijschrift ?? tekst(img.caption?.user),
      });
    }
  }
  const hoofd = [...lijst].sort((x, y) => (y?.heroMedia?.edges?.length ?? 0) - (x?.heroMedia?.edges?.length ?? 0))[0];
  const gezien = new Set<string>();
  const fotos: AirbnbFoto[] = [];
  for (const e of hoofd?.heroMedia?.edges ?? []) {
    const uri = e?.node?.image?.uri;
    if (!isFotoUrl(uri) || gezien.has(uri)) continue;
    gezien.add(uri);
    fotos.push({ url: uri, ...(info.get(uri) ?? { breedte: null, bijschrift: null }) });
  }
  const titel = lijst.map((pp) => tekst(pp?.title?.content)).find(Boolean) ?? null;
  if (fotos.length) return { roomId, titel, fotos, bron: "pagina" };
  return null;
}

async function viaApify(roomId: string): Promise<AirbnbAdvertentie | null> {
  const token = process.env.APIFY_TOKEN;
  if (!token) return null;
  const res = await fetch(
    `https://api.apify.com/v2/acts/tri_angle~airbnb-rooms-urls-scraper/run-sync-get-dataset-items?token=${token}&timeout=120`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startUrls: [{ url: `https://www.airbnb.com/rooms/${roomId}` }] }),
      signal: AbortSignal.timeout(140_000),
    },
  );
  if (!res.ok) return null;
  const items = await res.json().catch(() => null);
  const item = Array.isArray(items) ? items[0] : null;
  const fotos: AirbnbFoto[] = (item?.images ?? [])
    .filter((i: any) => isFotoUrl(i?.imageUrl))
    .map((i: any) => ({ url: i.imageUrl, breedte: null, bijschrift: typeof i.caption === "string" ? i.caption : null }));
  if (!fotos.length) return null;
  return { roomId, titel: typeof item?.title === "string" ? item.title : null, fotos, bron: "apify" };
}

export async function haalAirbnbFotos(link: string): Promise<AirbnbAdvertentie> {
  const roomId = await vindRoomId(link);
  let resultaat: AirbnbAdvertentie | null = null;
  try {
    resultaat = await viaPagina(roomId);
  } catch (err) {
    if (err instanceof AirbnbFout) throw err;
    console.error("[airbnb-fotos] pagina ophalen mislukt:", err);
  }
  if (!resultaat) {
    console.warn(`[airbnb-fotos] pagina gaf geen foto's voor ${roomId}, probeer Apify`);
    resultaat = await viaApify(roomId).catch((err) => {
      console.error("[airbnb-fotos] Apify mislukt:", err);
      return null;
    });
  }
  if (!resultaat) {
    throw new AirbnbFout("Het lukte nu niet om de foto's van Airbnb op te halen. Probeer het later nog eens, of upload je foto's zelf.");
  }
  return resultaat;
}

/** Formaat bij Airbnb: de kleinste breedte die het origineel dekt, zodat er niets wordt opgerekt. */
export function grootFormaat(foto: { url: string; breedte: number | null }): string {
  const breedtes = [1200, 1440, 1920, 2560];
  const b = foto.breedte ? breedtes.find((x) => x >= foto.breedte!) ?? 2560 : 1920;
  return `${foto.url}?im_w=${b}`;
}

export const kleinFormaat = (url: string) => `${url}?im_w=480`;
