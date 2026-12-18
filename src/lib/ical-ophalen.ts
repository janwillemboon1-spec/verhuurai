// iCal-links veilig ophalen (alleen op de server). Hosts plakken zelf een link, dus:
// alleen https, geen interne of lokale adressen, beperkte grootte en tijd, redirects zelf controleren.
import { lookup } from "node:dns/promises";
import net from "node:net";
import { leesIcal, type KalenderItem, type KalenderKanaal } from "@/lib/ical";

const MAX_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 8000;
const CACHE_MS = 10 * 60 * 1000; // zo vaak verversen de kanalen hun iCal ook niet
const OUD_MAX_MS = 6 * 60 * 60 * 1000; // bij een storing: laatst gelukte versie tot 6 uur oud gebruiken

export class IcalFout extends Error {}

function isPriveIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return isPriveIp(v6.slice(7));
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe8") || v6.startsWith("fe9") || v6.startsWith("fea") || v6.startsWith("feb");
}

// Alleen voor de lokale tests: precies één host (bijv. "127.0.0.1:4555") mag dan via http. Nooit zetten op Railway.
const testHost = () => process.env.ICAL_TEST_HOST || "";
const isTestUrl = (url: URL) => !!testHost() && url.host === testHost();

/** Controleert een link die een host invoert. Geeft een nette fouttekst of null. */
export function controleerIcalUrl(invoer: string): string | null {
  let url: URL;
  try { url = new URL(invoer.trim()); } catch { return "Dit is geen geldige link."; }
  if (isTestUrl(url)) return null;
  if (url.protocol !== "https:") return "Gebruik een link die met https:// begint.";
  if (invoer.length > 1000) return "Deze link is te lang.";
  if (url.username || url.password) return "Gebruik een link zonder gebruikersnaam of wachtwoord.";
  if (net.isIP(url.hostname.replace(/^\[|\]$/g, ""))) return "Gebruik de iCal-link van het kanaal, geen IP-adres.";
  return null;
}

async function controleerHost(hostnaam: string): Promise<void> {
  const adressen = await lookup(hostnaam, { all: true }).catch(() => []);
  if (!adressen.length) throw new IcalFout("Deze website is niet bereikbaar.");
  if (adressen.some((a) => isPriveIp(a.address))) throw new IcalFout("Deze link is niet toegestaan.");
}

async function haalTekst(start: string): Promise<string> {
  let url = start;
  for (let stap = 0; stap < 4; stap++) {
    const fout = controleerIcalUrl(url);
    if (fout) throw new IcalFout(fout);
    if (!isTestUrl(new URL(url))) await controleerHost(new URL(url).hostname);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "HostBoni-Kalenderbewaking/1.0", Accept: "text/calendar, text/plain, */*" },
      cache: "no-store",
    });
    if (res.status >= 300 && res.status < 400) {
      const volgende = res.headers.get("location");
      if (!volgende) throw new IcalFout("De link stuurt door naar een onbekend adres.");
      url = new URL(volgende, url).toString();
      continue;
    }
    if (!res.ok) throw new IcalFout(`Het kanaal gaf een foutmelding (${res.status}). Klopt de link nog?`);
    const lengte = Number(res.headers.get("content-length") || 0);
    if (lengte > MAX_BYTES) throw new IcalFout("Deze kalender is te groot.");
    const lezer = res.body?.getReader();
    if (!lezer) return "";
    const delen: Uint8Array[] = [];
    let totaal = 0;
    for (;;) {
      const { done, value } = await lezer.read();
      if (done) break;
      totaal += value.length;
      if (totaal > MAX_BYTES) { await lezer.cancel(); throw new IcalFout("Deze kalender is te groot."); }
      delen.push(value);
    }
    return new TextDecoder("utf-8").decode(Buffer.concat(delen));
  }
  throw new IcalFout("De link stuurt te vaak door.");
}

export interface Opgehaald {
  items: KalenderItem[] | null; // null = nog nooit gelukt
  opgehaaldOp: string | null; // ISO-tijd van de gebruikte versie
  fout: string | null; // fout bij de laatste poging
}

// Kleine cache in het geheugen: per link de laatst gelukte versie. Alleen datums, geen gastgegevens.
const cache = new Map<string, { items: KalenderItem[] | null; tijd: number; fout: string | null; poging: number }>();

/** Haalt één iCal-link op (met cache). Gooit nooit: fouten staan in `fout`. */
export async function haalIcal(url: string, kanaal: KalenderKanaal, opties: { vers?: boolean } = {}): Promise<Opgehaald> {
  const sleutel = `${kanaal}|${url}`;
  const nu = Date.now();
  const bekend = cache.get(sleutel);
  if (bekend && !opties.vers && nu - bekend.poging < CACHE_MS) {
    return { items: bekend.items, opgehaaldOp: bekend.items ? new Date(bekend.tijd).toISOString() : null, fout: bekend.fout };
  }
  try {
    const items = leesIcal(await haalTekst(url), kanaal);
    if (!items) throw new IcalFout("Deze link geeft geen kalender terug. Gebruik de iCal-exportlink van het kanaal.");
    cache.set(sleutel, { items, tijd: nu, fout: null, poging: nu });
    return { items, opgehaaldOp: new Date(nu).toISOString(), fout: null };
  } catch (err) {
    const fout = err instanceof IcalFout ? err.message
      : err instanceof Error && err.name === "TimeoutError" ? "Het kanaal reageerde niet op tijd."
      : "Ophalen mislukt.";
    if (bekend?.items && nu - bekend.tijd < OUD_MAX_MS) {
      cache.set(sleutel, { ...bekend, fout, poging: nu });
      return { items: bekend.items, opgehaaldOp: new Date(bekend.tijd).toISOString(), fout };
    }
    cache.set(sleutel, { items: null, tijd: 0, fout, poging: nu });
    return { items: null, opgehaaldOp: null, fout };
  }
}
