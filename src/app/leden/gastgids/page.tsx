import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LedenToolPoort } from "@/components/LedenToolPoort";
import { GastgidsTool } from "./GastgidsTool";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gastgids | HostBoni", robots: { index: false } };

export default async function GastgidsPagina() {
  const t = await getTranslations("gastgids");
  return (
    <LedenToolPoort sleutel="gastgids" pad="/leden/gastgids" toolNaam={t("titel")}>
      <GastgidsTool />
    </LedenToolPoort>
  );
}
