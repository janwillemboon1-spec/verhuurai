import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BoniAvatar } from "@/components/BoniAvatar";
import { TOOLS_CONFIG } from "@/lib/tools-config";
import { haalLidStatus } from "@/lib/leden";
import { ledenToolAan, type LedenToolSleutel } from "@/lib/ledentools";

// Poort voor een ledentool-pagina (server). Tool uit = 404. Niet ingelogd = naar inloggen.
// Geen lid = slotje met uitleg. Lid = de tool zelf.
export async function LedenToolPoort({ sleutel, pad, toolNaam, children }: {
  sleutel: LedenToolSleutel;
  pad: string;
  toolNaam: string;
  children: React.ReactNode;
}) {
  if (!ledenToolAan(sleutel)) notFound();
  const status = await haalLidStatus();
  if (status.status === "niet_ingelogd") redirect(`/login?next=${encodeURIComponent(pad)}`);
  if (status.status === "lid") return <>{children}</>;

  const t = await getTranslations("ledenTools");
  const lidWordenUrl = TOOLS_CONFIG.leden.lidWordenUrl;
  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-lg mx-auto card p-6 md:p-8 space-y-5 text-center relative">
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <span className="inline-flex items-center gap-1 bg-primary text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
            <span aria-hidden="true">🔒</span> {t("membersOnly")}
          </span>
        </div>
        <BoniAvatar size={72} className="mx-auto" />
        <h1 className="font-display text-2xl text-primary">{t("slotTitel", { tool: toolNaam })}</h1>
        <p className="text-text-secondary">{t("slotTekst")}</p>
        <p className="text-xs text-text-secondary">{t("ingelogdAls", { email: status.email })}</p>
        <div className="flex flex-col gap-2">
          {lidWordenUrl ? (
            <a href={lidWordenUrl} className="btn-primary">{t("wordLid")}</a>
          ) : (
            <Link href="/" className="btn-primary">{t("meerOverCommunity")}</Link>
          )}
          <Link href="/" className="text-sm text-accent hover:underline">{t("bekijkGratis")}</Link>
        </div>
      </div>
    </div>
  );
}
