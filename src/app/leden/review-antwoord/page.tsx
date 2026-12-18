import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LedenToolPoort } from "@/components/LedenToolPoort";
import { ReviewAntwoordTool } from "./ReviewAntwoordTool";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review-antwoord | HostBoni", robots: { index: false } };

export default async function ReviewAntwoordPagina() {
  const t = await getTranslations("reviewAntwoord");
  return (
    <LedenToolPoort sleutel="reviewAntwoord" pad="/leden/review-antwoord" toolNaam={t("titel")}>
      <ReviewAntwoordTool />
    </LedenToolPoort>
  );
}
