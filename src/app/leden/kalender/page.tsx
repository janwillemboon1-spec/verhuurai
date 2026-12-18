import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LedenToolPoort } from "@/components/LedenToolPoort";
import { KalenderTool } from "./KalenderTool";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kalenderbewaking | HostBoni", robots: { index: false } };

export default async function KalenderPagina() {
  const t = await getTranslations("kalender");
  return (
    <LedenToolPoort sleutel="kalender" pad="/leden/kalender" toolNaam={t("titel")}>
      <KalenderTool />
    </LedenToolPoort>
  );
}
