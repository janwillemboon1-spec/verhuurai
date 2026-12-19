import { TOOLS_CONFIG } from "@/lib/tools-config";

// Eén lijst met alle diensten, voor de homepage en het leden-dashboard.
// Titels en teksten staan in messages onder "diensten.<sleutel>".
export type DienstSleutel =
  | "listingOptimizer"
  | "hostPerformance"
  | "fotoOptimizer"
  | "reviewAntwoord"
  | "gastgids"
  | "prijsplan"
  | "kalender"
  | "prijscalculator"
  | "reviewRemover"
  | "titelCheck";

export interface Dienst {
  sleutel: DienstSleutel;
  emoji: string;
  /** true: alleen voor leden (slotje op de homepage). */
  alleenLeden: boolean;
  /** Link voor bezoekers op de homepage. */
  href: string;
  /** Link voor leden in het dashboard (waar ze de tool echt starten). */
  ledenHref: string;
  /** Uit via een vlag: dan nergens tonen. */
  aan: boolean;
}

export const DIENSTEN: Dienst[] = [
  { sleutel: "listingOptimizer", emoji: "📋", alleenLeden: true, href: "/listing-optimizer", ledenHref: "/community?tool=lo", aan: true },
  { sleutel: "hostPerformance", emoji: "⭐", alleenLeden: true, href: "/host-performance", ledenHref: "/community?tool=hp", aan: true },
  { sleutel: "fotoOptimizer", emoji: "📷", alleenLeden: true, href: "/photo-optimizer", ledenHref: "/community?tool=foto", aan: true },
  { sleutel: "reviewAntwoord", emoji: "💬", alleenLeden: true, href: "/leden/review-antwoord", ledenHref: "/leden/review-antwoord", aan: TOOLS_CONFIG.ledenTools.reviewAntwoord },
  { sleutel: "gastgids", emoji: "📖", alleenLeden: true, href: "/leden/gastgids", ledenHref: "/leden/gastgids", aan: TOOLS_CONFIG.ledenTools.gastgids },
  { sleutel: "prijsplan", emoji: "🗓️", alleenLeden: true, href: "/prijscalculator", ledenHref: "/prijscalculator", aan: TOOLS_CONFIG.ledenTools.prijsplan },
  { sleutel: "kalender", emoji: "📅", alleenLeden: true, href: "/leden/kalender", ledenHref: "/leden/kalender", aan: TOOLS_CONFIG.ledenTools.kalender },
  { sleutel: "prijscalculator", emoji: "💰", alleenLeden: false, href: "/prijscalculator", ledenHref: "/prijscalculator", aan: true },
  { sleutel: "reviewRemover", emoji: "⚖️", alleenLeden: false, href: "/review-remover", ledenHref: "/review-remover", aan: true },
  { sleutel: "titelCheck", emoji: "✏️", alleenLeden: false, href: "/gratis", ledenHref: "/gratis", aan: true },
];

export const dienst = (sleutel: DienstSleutel): Dienst => DIENSTEN.find((d) => d.sleutel === sleutel)!;
export const ledenDiensten = (): Dienst[] => DIENSTEN.filter((d) => d.aan && d.alleenLeden);
export const gratisDiensten = (): Dienst[] => DIENSTEN.filter((d) => d.aan && !d.alleenLeden);
