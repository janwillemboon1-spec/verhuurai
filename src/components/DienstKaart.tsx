"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { Dienst } from "@/lib/diensten";
import { MembersOnlyLabel } from "@/components/MembersOnlyLabel";

// Kaart voor de homepage, in dezelfde stijl als de grote productkaarten.
export function DienstKaart({ dienst }: { dienst: Dienst }) {
  const t = useTranslations("diensten");
  return (
    <div className={`card p-8 relative flex flex-col ${dienst.alleenLeden ? "" : "border-success/40"}`}>
      {dienst.alleenLeden ? (
        <MembersOnlyLabel altijd />
      ) : (
        <div className="absolute -top-3 right-6 bg-success text-white text-xs font-bold px-3 py-1 rounded-full">{t("gratis")}</div>
      )}
      <div className="text-5xl mb-5" aria-hidden="true">{dienst.emoji}</div>
      <h3 className="font-display text-2xl font-bold text-primary mb-3">{t(`${dienst.sleutel}.titel`)}</h3>
      <p className="text-text-secondary leading-relaxed mb-5">{t(`${dienst.sleutel}.tekst`)}</p>
      <div className="border-t border-border pt-4 mt-auto">
        <Link href={dienst.href} className="btn-primary text-sm w-full text-center flex items-center justify-center py-2.5">
          {dienst.alleenLeden ? t("openen") : t("proberen")}
        </Link>
      </div>
    </div>
  );
}
