// Alleen-voor-leden: teksten en prijsanker. Veilig voor browser en server.
import { TOOLS_CONFIG } from "@/lib/tools-config";
import { berekenPrijs } from "@/lib/foto-optimizer/pricing";

export const losseAankopenAan = (): boolean => TOOLS_CONFIG.verkoop.losseAankopen;

/** Toont de oude prijs zolang losse aankopen aan staan, anders de ledentekst. */
export function prijsTekst(los: string, lid = "Gratis voor leden"): string {
  return losseAankopenAan() ? los : lid;
}

const euro = (n: number) => `€${n.toFixed(2).replace(".", ",")}`;

/** "Los kostte dit ± €45": Listing Optimizer + Host Performance + een gewone set foto's (staffel geldt voor alle foto's). */
export function prijsanker() {
  const a = TOOLS_CONFIG.verkoop.prijsanker;
  const fotos = berekenPrijs(a.fotosVoorbeeld).totaal;
  const totaal = a.listingOptimizer + a.hostPerformance + fotos;
  return {
    totaal,
    totaalTekst: `± €${Math.round(totaal)}`,
    uitleg: `Listing Optimizer ${euro(a.listingOptimizer)} + Host Performance Audit ${euro(a.hostPerformance)} + ${a.fotosVoorbeeld} foto's ${euro(fotos)}`,
    ledenprijs: `€${TOOLS_CONFIG.leden.prijsPerMaand} per maand of €${TOOLS_CONFIG.leden.prijsPerJaar} per jaar`,
  };
}
