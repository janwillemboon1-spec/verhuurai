// Pure hulpfuncties voor "Mijn woning": trend, volgende stap, fair use. Geen database hier.

// "prijzen" wordt nog vastgelegd door de prijscalculator, maar staat niet meer als stap op de woningkaart.
export type MeetType = "advertentie" | "fotos" | "reviews" | "prijzen";
/** De drie stappen per woning, in deze volgorde: Listing Optimizer, Photo Optimizer, Host Performance Audit. */
export const MEET_TYPES: MeetType[] = ["advertentie", "fotos", "reviews"];

export interface Meting {
  id: string;
  woning_id: string;
  type: MeetType;
  score: number | null;
  rapport_tabel: string | null;
  rapport_id: string | null;
  gemeten_op: string;
}

export interface ScoreStand {
  type: MeetType;
  laatste: Meting | null;
  vorige: Meting | null;
  /** Verschil met de vorige meting in punten, of null als er niets te vergelijken is. */
  trend: number | null;
}

/** Laatste en vorige meting per type, voor één woning. */
export function standPerType(metingen: Meting[]): Record<MeetType, ScoreStand> {
  const uit = {} as Record<MeetType, ScoreStand>;
  for (const type of MEET_TYPES) {
    const lijst = metingen
      .filter((m) => m.type === type)
      .sort((a, b) => b.gemeten_op.localeCompare(a.gemeten_op));
    const [laatste = null, vorige = null] = lijst;
    const trend =
      laatste?.score != null && vorige?.score != null ? laatste.score - vorige.score : null;
    uit[type] = { type, laatste, vorige, trend };
  }
  return uit;
}

/** De ene tool die nu het meest oplevert: eerst wat nog nooit gemeten is, dan de laagste score, dan de oudste meting. */
export function volgendeStap(stand: Record<MeetType, ScoreStand>, nu = new Date()): { type: MeetType; reden: string } {
  for (const type of MEET_TYPES) {
    if (!stand[type].laatste) return { type, reden: "nog niet gemeten" };
  }
  const metScore = MEET_TYPES.filter((t) => stand[t].laatste?.score != null)
    .sort((a, b) => (stand[a].laatste!.score! - stand[b].laatste!.score!));
  if (metScore.length && stand[metScore[0]].laatste!.score! < 70) {
    return { type: metScore[0], reden: "laagste score" };
  }
  const oudste = [...MEET_TYPES].sort((a, b) =>
    stand[a].laatste!.gemeten_op.localeCompare(stand[b].laatste!.gemeten_op)
  )[0];
  const dagen = Math.floor((nu.getTime() - new Date(stand[oudste].laatste!.gemeten_op).getTime()) / 86400000);
  return { type: oudste, reden: `${dagen} dagen geleden gemeten` };
}

/** Score uit een rapport halen. Advertentie: totaalscore 0-100. Reviews: % positief. Foto's en prijzen: geen score. */
export function scoreUitRapport(type: MeetType, rapportJson: any): number | null {
  const getal = (x: unknown) => (typeof x === "number" && isFinite(x) ? Math.max(0, Math.min(100, Math.round(x))) : null);
  if (type === "advertentie") return getal(rapportJson?.totaalscore);
  if (type === "reviews") return getal(rapportJson?.sentiment?.positief);
  return null;
}

