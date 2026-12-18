// Pure logica van de ledensync: wat moet er veranderen, gegeven de huidige tabel en de lijst uit MailBlue.
// Geen database of netwerk hier, zodat dit los te testen is.
import type { LidRij } from "@/lib/leden";

export interface SyncPlan {
  upserts: { email: string; tag: string; bron: "mailblue"; gesynchroniseerd_op: string }[];
  /** Handmatige leden die nu ook via MailBlue lid zijn: hun handmatige einddatum vervalt. */
  handmatigNaarMailblue: string[];
  /** Tag terug in MailBlue na 'tag_weg': toegang weer aan. */
  aanzetten: string[];
  /** MailBlue-lid zonder tag: toegang uit (reden 'tag_weg'). */
  uitzetten: string[];
  /** Gezet als het uitzetten om veiligheidsredenen is overgeslagen. */
  uitzettenOvergeslagen: string | null;
}

export const VEILIGHEIDSREM = {
  // Zet nooit meer dan dit deel van de actieve MailBlue-leden in één keer uit...
  maxAandeel: 0.3,
  // ...tenzij het om maar een paar mensen gaat.
  altijdToegestaan: 5,
};

export function maakSyncPlan(
  bestaand: LidRij[],
  acLeden: Record<string, string>,
  alleTagsGevonden: boolean,
  nu: string
): SyncPlan {
  const perEmail = new Map(bestaand.map((r) => [r.email.toLowerCase().trim(), r]));
  const acEmails = new Set(Object.keys(acLeden));

  const upserts = Object.entries(acLeden).map(([email, tag]) => ({
    email,
    tag,
    bron: "mailblue" as const,
    gesynchroniseerd_op: nu,
  }));

  const handmatigNaarMailblue: string[] = [];
  const aanzetten: string[] = [];
  for (const email of Array.from(acEmails)) {
    const rij = perEmail.get(email);
    if (!rij) continue;
    if (rij.bron === "handmatig" && rij.verloopt_op) handmatigNaarMailblue.push(email);
    // Alleen automatisch uitgezette toegang komt automatisch terug; een handmatige pauze niet.
    if (rij.toegang_uit_op && rij.toegang_uit_reden === "tag_weg") aanzetten.push(email);
  }

  const actieveMailblue = bestaand.filter((r) => r.bron === "mailblue" && !r.toegang_uit_op);
  const kandidaten = actieveMailblue
    .map((r) => r.email.toLowerCase().trim())
    .filter((email) => !acEmails.has(email));

  let uitzettenOvergeslagen: string | null = null;
  if (kandidaten.length > 0) {
    if (acEmails.size === 0) {
      uitzettenOvergeslagen = "MailBlue gaf geen enkel lid terug";
    } else if (!alleTagsGevonden) {
      uitzettenOvergeslagen = "Niet alle ledentags gevonden in MailBlue";
    } else if (
      kandidaten.length > VEILIGHEIDSREM.altijdToegestaan &&
      kandidaten.length > actieveMailblue.length * VEILIGHEIDSREM.maxAandeel
    ) {
      uitzettenOvergeslagen = `Te veel tegelijk (${kandidaten.length} van ${actieveMailblue.length}); controleer MailBlue`;
    }
  }

  return {
    upserts,
    handmatigNaarMailblue,
    aanzetten,
    uitzetten: uitzettenOvergeslagen ? [] : kandidaten,
    uitzettenOvergeslagen,
  };
}
