import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ledenToolAan } from "@/lib/ledentools";
import { schoonmaakOverzicht } from "@/lib/kalender-db";
import { SchoonmaakLijst } from "./SchoonmaakLijst";

// Openbare lijst voor de schoonmaker: geen account nodig, alleen te vinden met de geheime link.
export const dynamic = "force-dynamic";
// Nooit databasevragen cachen: lidmaatschap, links en codes moeten altijd actueel zijn.
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Schoonmaaklijst", robots: { index: false, follow: false } };

export default async function SchoonmaakPagina({ params }: { params: { token: string } }) {
  if (!ledenToolAan("kalender")) notFound();
  const overzicht = await schoonmaakOverzicht(params.token);
  if (overzicht === "niet-gevonden") notFound();
  const t = await getTranslations("schoonmaak");
  if (overzicht === "geen-lid") {
    return (
      <div className="-mt-16 min-h-screen bg-background py-16 px-4">
        <div className="max-w-xl mx-auto card p-6 text-center"><p className="text-[15px] text-primary">{t("nietBeschikbaar")}</p></div>
      </div>
    );
  }
  return (
    <div className="-mt-16 min-h-screen bg-background py-8 px-4">
      <SchoonmaakLijst token={params.token} overzicht={overzicht} />
    </div>
  );
}
