// iCal lezen, samenvoegen, controleren en exporteren. Zuivere functies, geen netwerk of database.
// Er wordt niets van gasten bewaard: alleen datums, kanaal en soort (boeking of blokkade).

export const KALENDER_KANALEN = ["airbnb", "booking", "vrbo", "anders"] as const;
export type KalenderKanaal = (typeof KALENDER_KANALEN)[number];

export interface KalenderItem {
  start: string; // YYYY-MM-DD, eerste nacht
  eind: string; // YYYY-MM-DD, vertrekdag (niet meer bezet)
  soort: "boeking" | "blokkade";
}

export interface Bezetting {
  start: string;
  eind: string;
  soort: "boeking" | "blokkade";
  kanalen: KalenderKanaal[];
}

export interface DubbeleBoeking {
  a: Bezetting;
  b: Bezetting;
  vanaf: string;
  tot: string;
}

export interface LosseNachten {
  vanaf: string;
  tot: string;
  nachten: number;
}

export interface Wissel {
  datum: string; // vertrekdag = schoonmaakdag
  kanalen: KalenderKanaal[];
  volgendeAankomst: string | null;
  zelfdeDag: boolean;
}

// ── Datums ─────────────────────────────────────────────────────────────────────

const DAG = 86_400_000;
const naarMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const naarDatum = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const plusDagen = (d: string, n: number) => naarDatum(naarMs(d) + n * DAG);
export const dagenTussen = (van: string, tot: string) => Math.round((naarMs(tot) - naarMs(van)) / DAG);

/** Datum van vandaag in Nederland, als YYYY-MM-DD. */
export function vandaagNL(nu: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).format(nu);
}

// ── Lezen ──────────────────────────────────────────────────────────────────────

/** Haalt "YYYYMMDD" uit een DTSTART/DTEND-waarde (DATE of DATE-TIME). */
function leesDatum(waarde: string): string | null {
  const m = waarde.trim().match(/^(\d{4})(\d{2})(\d{2})/);
  if (!m) return null;
  const d = `${m[1]}-${m[2]}-${m[3]}`;
  return Number.isNaN(naarMs(d)) ? null : d;
}

/** Bepaalt of een item een echte boeking is of alleen geblokkeerd. */
export function soortVan(kanaal: KalenderKanaal, samenvatting: string): "boeking" | "blokkade" {
  const s = samenvatting.toLowerCase();
  // Booking.com zet alles als "CLOSED - Not available", ook echte boekingen: altijd als boeking tellen.
  if (kanaal === "booking") return "boeking";
  if (/not available|unavailable|blocked|closed|niet beschikbaar|geblokkeerd|nicht verfügbar|gesperrt/.test(s)) return "blokkade";
  return "boeking";
}

/** Leest een iCal-bestand. Geeft null als het geen kalender is. Bewaart geen namen, telefoonnummers of beschrijvingen. */
export function leesIcal(tekst: string, kanaal: KalenderKanaal): KalenderItem[] | null {
  if (!/BEGIN:VCALENDAR/i.test(tekst)) return null;
  // Regels die met een spatie of tab beginnen horen bij de vorige regel.
  const regels = tekst.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const items: KalenderItem[] = [];
  let huidig: { start?: string; eind?: string; samenvatting: string; status: string } | null = null;
  for (const regel of regels) {
    const r = regel.trim();
    if (/^BEGIN:VEVENT$/i.test(r)) { huidig = { samenvatting: "", status: "" }; continue; }
    if (/^END:VEVENT$/i.test(r)) {
      if (huidig?.start && !/CANCELLED/i.test(huidig.status)) {
        const eind = huidig.eind && huidig.eind > huidig.start ? huidig.eind : plusDagen(huidig.start, 1);
        items.push({ start: huidig.start, eind, soort: soortVan(kanaal, huidig.samenvatting) });
      }
      huidig = null;
      continue;
    }
    if (!huidig) continue;
    const dubbelepunt = r.indexOf(":");
    if (dubbelepunt < 0) continue;
    const sleutel = r.slice(0, dubbelepunt).split(";")[0].toUpperCase();
    const waarde = r.slice(dubbelepunt + 1);
    if (sleutel === "DTSTART") huidig.start = leesDatum(waarde) ?? undefined;
    else if (sleutel === "DTEND") huidig.eind = leesDatum(waarde) ?? undefined;
    else if (sleutel === "SUMMARY") huidig.samenvatting = waarde.slice(0, 200);
    else if (sleutel === "STATUS") huidig.status = waarde;
  }
  return items;
}

// ── Samenvoegen en controleren ──────────────────────────────────────────────────

/**
 * Voegt items van alle kanalen samen. Precies dezelfde periode op meerdere kanalen is
 * dezelfde boeking die al gesynchroniseerd is (bijvoorbeeld via een geïmporteerde kalender).
 */
export function voegSamen(feeds: { kanaal: KalenderKanaal; items: KalenderItem[] }[]): Bezetting[] {
  const perPeriode = new Map<string, Bezetting>();
  for (const { kanaal, items } of feeds) {
    for (const it of items) {
      const sleutel = `${it.start}|${it.eind}`;
      const b = perPeriode.get(sleutel);
      if (!b) perPeriode.set(sleutel, { start: it.start, eind: it.eind, soort: it.soort, kanalen: [kanaal] });
      else {
        if (!b.kanalen.includes(kanaal)) b.kanalen.push(kanaal);
        if (it.soort === "boeking") b.soort = "boeking";
      }
    }
  }
  return Array.from(perPeriode.values()).sort((x, y) => x.start.localeCompare(y.start) || x.eind.localeCompare(y.eind));
}

/** Twee boekingen van verschillende kanalen die deels overlappen. */
export function zoekDubbeleBoekingen(bezet: Bezetting[], vanaf: string): DubbeleBoeking[] {
  const boekingen = bezet.filter((b) => b.soort === "boeking" && b.eind > vanaf);
  const uit: DubbeleBoeking[] = [];
  for (let i = 0; i < boekingen.length; i++) {
    for (let j = i + 1; j < boekingen.length; j++) {
      const a = boekingen[i], b = boekingen[j];
      if (b.start >= a.eind) break; // gesorteerd op start: verder geen overlap met a
      if (a.kanalen.some((k) => b.kanalen.includes(k))) continue;
      uit.push({ a, b, vanaf: b.start > a.start ? b.start : a.start, tot: b.eind < a.eind ? b.eind : a.eind });
    }
  }
  return uit;
}

/** Vrije gaten tussen twee bezette periodes die korter zijn dan het minimumverblijf. */
export function zoekLosseNachten(bezet: Bezetting[], minNachten: number, vanaf: string, tot: string): LosseNachten[] {
  if (minNachten < 2) return [];
  // Bezette periodes samenvoegen tot aaneengesloten blokken
  const blokken: { start: string; eind: string }[] = [];
  for (const b of [...bezet].sort((x, y) => x.start.localeCompare(y.start))) {
    const laatste = blokken[blokken.length - 1];
    if (laatste && b.start <= laatste.eind) { if (b.eind > laatste.eind) laatste.eind = b.eind; }
    else blokken.push({ start: b.start, eind: b.eind });
  }
  const uit: LosseNachten[] = [];
  for (let i = 0; i + 1 < blokken.length; i++) {
    const gatVan = blokken[i].eind, gatTot = blokken[i + 1].start;
    if (gatVan < vanaf || gatVan >= tot) continue;
    const nachten = dagenTussen(gatVan, gatTot);
    if (nachten >= 1 && nachten < minNachten) uit.push({ vanaf: gatVan, tot: gatTot, nachten });
  }
  return uit;
}

/** Schoonmaakmomenten: elke vertrekdag van een boeking, met de volgende aankomst. */
export function maakWissels(bezet: Bezetting[], vanaf: string, tot: string): Wissel[] {
  const boekingen = bezet.filter((b) => b.soort === "boeking");
  const vertrekdagen = Array.from(new Set(boekingen.map((b) => b.eind))).filter((d) => d >= vanaf && d <= tot).sort();
  return vertrekdagen.map((datum) => {
    const volgende = boekingen.filter((b) => b.start >= datum).sort((x, y) => x.start.localeCompare(y.start))[0];
    const kanalen = Array.from(new Set(boekingen.filter((b) => b.eind === datum).flatMap((b) => b.kanalen)));
    return { datum, kanalen, volgendeAankomst: volgende?.start ?? null, zelfdeDag: volgende?.start === datum };
  });
}

// ── Exporteren ─────────────────────────────────────────────────────────────────

/**
 * Maakt een iCal-bestand met alle bezette periodes, behalve die alleen van `zonder` komen.
 * Zo krijgt elk kanaal alleen de boekingen van de andere kanalen terug en ontstaat er geen kringloop.
 */
export function maakIcal(bezet: Bezetting[], opts: { naam: string; zonder?: KalenderKanaal; sleutel: string; nu?: Date }): string {
  const stempel = (opts.nu ?? new Date()).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const regels = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HostBoni//Kalenderbewaking//NL",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${opts.naam.replace(/[\r\n,;\\]/g, " ").slice(0, 80)}`,
  ];
  for (const b of bezet) {
    if (opts.zonder && b.kanalen.every((k) => k === opts.zonder)) continue;
    regels.push(
      "BEGIN:VEVENT",
      `UID:${b.start.replace(/-/g, "")}-${b.eind.replace(/-/g, "")}-${opts.sleutel}@hostboni.com`,
      `DTSTAMP:${stempel}`,
      `DTSTART;VALUE=DATE:${b.start.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${b.eind.replace(/-/g, "")}`,
      "SUMMARY:Not available",
      "TRANSP:OPAQUE",
      "END:VEVENT",
    );
  }
  regels.push("END:VCALENDAR");
  return regels.join("\r\n") + "\r\n";
}
