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
  },
} as const;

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
