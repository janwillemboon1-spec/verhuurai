// Prijsplan (ledentool): stappenplan om de uitkomst van de prijscalculator in Airbnb in te stellen.
// Puur rekenwerk, geen AI. Het is een advies, geen dynamische prijsengine.

// Zelfde opslagen als in prijscalculator/page.tsx en PrijsResultaat.tsx (bewaakt door een test).
export const PRIJS_MODIFIERS = {
  laag: { min: -0.3, max: -0.15 },
  tussen: { min: -0.05, max: 0.1 },
  hoog: { min: 0.2, max: 0.5 },
  vakantie: { min: 0.15, max: 0.4 },
  evenement: { min: 0.3, max: 0.8 },
  feestdag: { min: 0.3, max: 0.8 },
  weekend: { min: 0.1, max: 0.25 },
  weekdag: { min: -0.2, max: -0.1 },
} as const;

export type Seizoen = "laag" | "tussen" | "hoog" | "vakantie";
type Bereik = { min: number; max: number };

export interface PlanBijzonder { naam: string; datum: string; datumTot?: string | null; type: string }
export interface PlanAnalyse {
  seizoenen?: Record<string, string>;
  vakanties?: PlanBijzonder[];
  evenementen?: PlanBijzonder[];
  feestdagen?: PlanBijzonder[];
}

export interface PlanPeriode {
  van: string; // JJJJ-MM-DD
  tot: string;
  seizoen: Seizoen;
  weekdag: number; // bij weekverhuur: de prijs per nacht
  weekend: number | null;
  minNachten: number;
}

export interface PlanDag {
  naam: string;
  van: string;
  tot: string;
  soort: "feestdag" | "evenement" | "vakantie";
  prijs: number;
  minNachten: number;
}

export interface Prijsplan {
  weekverhuur: boolean;
  basisprijs: number;
  weekendprijs: number | null;
  standaardMinNachten: number;
  periodes: PlanPeriode[];
  bijzondereDagen: PlanDag[];
  vroegboek: { aanbevolen: boolean; procent: number; maanden: number };
  lastMinute: { procent: number; dagen: number; rustigeMaanden: number[]; drukkeMaanden: number[] };
}

const midden = (basis: number, a: Bereik, b: Bereik = { min: 0, max: 0 }) =>
  Math.round((Math.round(basis * (1 + a.min + b.min)) + Math.round(basis * (1 + a.max + b.max))) / 2);

const seizoenVan = (analyse: PlanAnalyse, maand: number): Seizoen => {
  const s = analyse.seizoenen?.[String(maand)];
  return s === "laag" || s === "hoog" || s === "vakantie" || s === "tussen" ? s : "tussen";
};

const pad = (n: number) => String(n).padStart(2, "0");
const laatsteDag = (jaar: number, maand: number) => new Date(Date.UTC(jaar, maand, 0)).getUTCDate();

/** Minimumverblijf per seizoen: hoe drukker, hoe langer. Bij weekverhuur (6+ nachten) blijft het eigen minimum staan. */
export function minNachtenVoor(seizoen: Seizoen, eigenMin: number): number {
  const eigen = Math.max(1, Math.round(eigenMin) || 1);
  if (eigen >= 6) return eigen;
  if (seizoen === "hoog" || seizoen === "vakantie") return Math.max(eigen, 3);
  if (seizoen === "tussen") return Math.max(eigen, 2);
  return eigen;
}

export function maakPrijsplan(analyse: PlanAnalyse, basis: number, eigenMin: number, jaar: number): Prijsplan {
  const weekverhuur = eigenMin >= 6;
  const tussen = PRIJS_MODIFIERS.tussen;

  // Aaneengesloten maanden met hetzelfde seizoen worden één periode
  const periodes: PlanPeriode[] = [];
  for (let m = 1; m <= 12; m++) {
    const seizoen = seizoenVan(analyse, m);
    const vorige = periodes[periodes.length - 1];
    if (vorige && vorige.seizoen === seizoen) {
      vorige.tot = `${jaar}-${pad(m)}-${pad(laatsteDag(jaar, m))}`;
      continue;
    }
    const mod = PRIJS_MODIFIERS[seizoen];
    periodes.push({
      van: `${jaar}-${pad(m)}-01`,
      tot: `${jaar}-${pad(m)}-${pad(laatsteDag(jaar, m))}`,
      seizoen,
      weekdag: weekverhuur ? midden(basis, mod) : midden(basis, mod, PRIJS_MODIFIERS.weekdag),
      weekend: weekverhuur ? null : midden(basis, mod, PRIJS_MODIFIERS.weekend),
      minNachten: minNachtenVoor(seizoen, eigenMin),
    });
  }

  // Feestdagen, evenementen en vakanties: hoogste opslag van seizoen en dag (kerst in hoogseizoen: +80%)
  const dagen: PlanDag[] = [];
  const bronnen: [PlanBijzonder[] | undefined, PlanDag["soort"]][] = [
    [analyse.feestdagen, "feestdag"], [analyse.evenementen, "evenement"], [analyse.vakanties, "vakantie"],
  ];
  for (const [lijst, soort] of bronnen) {
    for (const d of lijst || []) {
      if (!d?.datum || !d.datum.startsWith(String(jaar))) continue;
      const maand = parseInt(d.datum.slice(5, 7), 10);
      const seizoen = seizoenVan(analyse, maand);
      const sMod = PRIJS_MODIFIERS[seizoen];
      const dMod = PRIJS_MODIFIERS[(d.type as keyof typeof PRIJS_MODIFIERS)] || PRIJS_MODIFIERS[soort === "vakantie" ? "vakantie" : "evenement"];
      const kerst = d.naam?.toLowerCase().includes("kerst") && seizoen === "hoog";
      const effectief = kerst ? { min: 0.8, max: 0.8 } : { min: Math.max(sMod.min, dMod.min), max: Math.max(sMod.max, dMod.max) };
      const tot = d.datumTot && d.datumTot >= d.datum ? d.datumTot.slice(0, 10) : d.datum.slice(0, 10);
      dagen.push({
        naam: d.naam,
        van: d.datum.slice(0, 10),
        tot,
        soort,
        prijs: midden(basis, effectief),
        minNachten: weekverhuur ? Math.max(1, Math.round(eigenMin)) : Math.max(minNachtenVoor(seizoen, eigenMin), 2),
      });
    }
  }
  dagen.sort((a, b) => a.van.localeCompare(b.van));
  const uniek = dagen.filter((d, i) => dagen.findIndex((x) => x.naam === d.naam && x.van === d.van) === i);

  const seizoenPerMaand = Array.from({ length: 12 }, (_, i) => seizoenVan(analyse, i + 1));
  const rustig = seizoenPerMaand.flatMap((s, i) => (s === "laag" ? [i + 1] : []));
  const druk = seizoenPerMaand.flatMap((s, i) => (s === "hoog" || s === "vakantie" ? [i + 1] : []));

  return {
    weekverhuur,
    basisprijs: weekverhuur ? midden(basis, tussen) : midden(basis, tussen, PRIJS_MODIFIERS.weekdag),
    weekendprijs: weekverhuur ? null : midden(basis, tussen, PRIJS_MODIFIERS.weekend),
    standaardMinNachten: Math.max(1, Math.round(eigenMin) || 1),
    periodes,
    bijzondereDagen: uniek.slice(0, 20),
    vroegboek: { aanbevolen: rustig.length >= 3, procent: 5, maanden: 3 },
    lastMinute: { procent: 10, dagen: 7, rustigeMaanden: rustig, drukkeMaanden: druk },
  };
}

/** Platte tekst om te kopiëren (notities, mail aan jezelf). Teksten komen uit messages via `t`. */
export function planAlsTekst(plan: Prijsplan, regels: { kop: string; periode: (p: PlanPeriode) => string; dag: (d: PlanDag) => string; extra: string[] }): string {
  return [regels.kop, "", ...plan.periodes.map(regels.periode), "", ...plan.bijzondereDagen.map(regels.dag), "", ...regels.extra].join("\n");
}
