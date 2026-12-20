// Centrale instellingen voor de HostBoni-tools.
// Wijzig hier, niet verspreid in de code.

export const TOOLS_CONFIG = {
  invoer: {
    // Automatisch ophalen via een Airbnb-URL (Apify / scrapen).
    // Blijft standaard aan tot Jan Willem anders beslist.
    scrapen: true,
    // Plan B: zelf invullen of plakken (zonder URL, ook voor Booking.com e.d.).
    zelfInvullen: true,
    // Plan B: screenshots laten uitlezen door de AI. Beelden worden nooit opgeslagen.
    screenshots: true,
  },
  screenshots: {
    maxAantal: 6,
    maxBytesPerBeeld: 4 * 1024 * 1024,
    // Grens per IP-adres per uur (kosten AI). Fair use per lid volgt in stap 2.
    maxPerUur: 15,
  },
  leden: {
    // Hoe lang een ledentoken (voor de foto-optimizer en start-hp) geldig is.
    tokenGeldigUren: 2,
    // Ledenprijs, bevestigd door Jan Willem 18-12-2026.
    prijsPerMaand: 39,
    prijsPerJaar: 350,
    // "Word lid"-knoppen gaan eerst naar de salespagina (Jan Willem 19-12-2026), die naar de checkout.
    lidWordenUrl: "/superhost-community",
    // Plug&Pay-checkout van de Superhost Community (Jan Willem 18-12-2026). Ook voor "Word weer lid".
    afrekenUrl: "https://boonvakantieverhuur.plugandpay.com/checkout/membership",
  },
  verkoop: {
    // Besluit Jan Willem 18-12-2026: HostBoni alleen voor leden, geen losse aankopen meer.
    // false = afrekenen staat uit (routes bestaan nog, geven 403). Zet op true om terug te gaan.
    losseAankopen: false,
    // Losse prijzen van vroeger, alleen voor het prijsanker ("los kostte dit ± €52", met 25 foto's: Jan Willem 18-12-2026).
    prijsanker: { listingOptimizer: 14.99, hostPerformance: 7.99, fotosVoorbeeld: 25 },
  },
  fotoOptimizer: {
    // Harde grens: zoveel foto's per lid per kalendermaand (Jan Willem 20-12-2026).
    // Telt gestarte sessies (betaald, verwerking, klaar); opnieuw bewerken telt niet mee.
    fotosPerLidPerMaand: 50,
    // Wie meer wil, neemt contact op met Jan Willem.
    contactEmail: "info@boonvakantieverhuur.nl",
  },
  fairUse: {
    // Grens per woning per maand: 10 is goed voor nu (Jan Willem 18-12-2026). Boven de grens: vriendelijke melding, geen blokkade.
    perWoningPerMaand: 10,
  },
  activeCampaign: {
    // Tag per gebruikte tool naar ActiveCampaign. Staat uit tot Emma de namen geeft. [OPEN]
    tagsAan: false,
    tags: {
      "listing-optimizer": "HostBoni: Listing Optimizer gebruikt",
      "host-performance": "HostBoni: Host Performance gebruikt",
      "foto-optimizer": "HostBoni: Foto Optimizer gebruikt",
      "prijscalculator": "HostBoni: Prijscalculator gebruikt",
      "titelanalyse": "HostBoni: Titelanalyse gebruikt",
      "review-remover": "HostBoni: Review Remover gebruikt",
      "review-antwoord": "HostBoni: Review-antwoord gebruikt",
      "gastgids": "HostBoni: Gastgids gebruikt",
      "prijsplan": "HostBoni: Prijsplan Airbnb gebruikt",
      "kalender": "HostBoni: Kalenderbewaking gebruikt",
    } as Record<string, string>,
  },
  herinnering: {
    // Maandelijkse "opnieuw meten"-mail. Staat uit: mails naar echte leden pas na akkoord van Jan Willem.
    aan: false,
    naDagen: 30,
  },
  ledenTools: {
    // Stap 3: nieuwe tools, eerst alleen voor leden (niet publiek, niet te koop).
    // false = tool is weg: geen kaart, pagina geeft 404, API weigert.
    reviewAntwoord: true as boolean,
    gastgids: true as boolean,
    prijsplan: true as boolean,
    // Tool 4: kalenderbewaking (iCal samenvoegen, waarschuwingen) en wissels met schoonmaaklink. Geen AI.
    kalender: true as boolean,
    // AI-model voor de nieuwe ledentools. Eén plek om te wisselen.
    model: "claude-opus-5-5",
    // Rem op AI-kosten: zoveel AI-aanvragen per lid per dag over de nieuwe tools samen.
    // Daarboven: vriendelijke melding "morgen weer". Los van de fair-use-melding per woning.
    maxAiPerDag: 30,
  },
  startHier: {
    // [OPEN] Tekst en Huddle-link komen van Hugo.
    huddleUrl: "",
    stappen: [
      { id: "tool", tekst: "Gebruik één tool voor je woning" },
      { id: "delen", tekst: "Deel je resultaat in de community en vraag om feedback" },
    ],
  },
} as const;

export type ToolNaam =
  | "listing-optimizer" | "host-performance" | "foto-optimizer"
  | "prijscalculator" | "titelanalyse" | "review-remover"
  | "review-antwoord" | "gastgids" | "prijsplan" | "kalender";

export const KANALEN = [
  { waarde: "airbnb", label: "Airbnb" },
  { waarde: "booking", label: "Booking.com" },
  { waarde: "vrbo", label: "Vrbo" },
  { waarde: "anders", label: "Ander kanaal of eigen website" },
] as const;

export type Kanaal = (typeof KANALEN)[number]["waarde"];

export function kanaalNaam(kanaal?: string | null): string {
  return KANALEN.find((k) => k.waarde === kanaal)?.label ?? "Airbnb";
}
