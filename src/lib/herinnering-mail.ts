// Inhoud van de maandelijkse "opnieuw meten"-mail. Puur, zodat hij los te bekijken is.
import { MEET_TYPES, standPerType, type Meting } from "./woning-scores";

const LABEL = { advertentie: "Advertentie", fotos: "Foto's", reviews: "Reviews", prijzen: "Prijzen" } as const;

export function bouwHerinneringMail(woningNaam: string, metingen: Meting[], dashboardUrl: string): { onderwerp: string; html: string } {
  const stand = standPerType(metingen);
  const regels = MEET_TYPES.map((t) => {
    const s = stand[t];
    if (!s.laatste) return `<li>${LABEL[t]}: nog niet gemeten</li>`;
    if (s.laatste.score == null) return `<li>${LABEL[t]}: ${t === "fotos" ? "verbeterd" : "plan gemaakt"} op ${new Date(s.laatste.gemeten_op).toLocaleDateString("nl-NL")}</li>`;
    const verschil = s.trend == null ? "" : s.trend === 0 ? " (gelijk aan de vorige keer)" : ` (${s.trend > 0 ? "+" : ""}${s.trend} t.o.v. de vorige keer)`;
    return `<li>${LABEL[t]}: ${s.laatste.score}/100${verschil}</li>`;
  }).join("");
  return {
    onderwerp: `Tijd om ${woningNaam} opnieuw te meten`,
    html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1B2B4B">
      <h2 style="margin:0 0 12px">Hoe staat ${woningNaam} ervoor?</h2>
      <p>Het is een maand geleden dat je ${woningNaam} hebt gemeten. Dit was de stand:</p>
      <ul>${regels}</ul>
      <p>Meet opnieuw, dan zie je wat je veranderingen hebben opgeleverd. Als lid is dat gratis.</p>
      <p><a href="${dashboardUrl}" style="background:#FF6B6B;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:bold">Opnieuw meten →</a></p>
      <p style="color:#9ca3af;font-size:12px">Je krijgt deze mail omdat je lid bent van de Superhost Community en een woning in HostBoni hebt.</p>
    </div>`,
  };
}

