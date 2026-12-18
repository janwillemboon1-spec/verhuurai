"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { TOOLS_CONFIG } from "@/lib/tools-config";
import { maakPrijsplan, planAlsTekst, type PlanAnalyse } from "@/lib/prijsplan";

// Ledenuitbreiding van de prijscalculator: stappenplan om de prijzen in Airbnb in te stellen.
export function PrijsPlan({ analyse, basis, minN, jaar }: { analyse: PlanAnalyse; basis: number; minN: number; jaar: number }) {
  const t = useTranslations("prijsplan");
  const tl = useTranslations("ledenTools");
  const locale = useLocale();
  const [status, setStatus] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [gekopieerd, setGekopieerd] = useState(false);
  const aan = TOOLS_CONFIG.ledenTools.prijsplan;

  useEffect(() => {
    if (!aan) return;
    fetch("/api/lid").then((r) => r.json()).then((d) => setStatus(d.status)).catch(() => setStatus("onbekend"));
  }, [aan]);

  const plan = useMemo(() => maakPrijsplan(analyse, basis, minN, jaar), [analyse, basis, minN, jaar]);
  if (!aan || status === null || !basis) return null;

  const datum = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale === "en" ? "en-GB" : "nl-NL", { day: "numeric", month: "short" });
  const bereik = (van: string, tot: string) => (van === tot ? datum(van) : `${datum(van)} – ${datum(tot)}`);
  const maandNaam = (m: number) => new Date(Date.UTC(jaar, m - 1, 15)).toLocaleDateString(locale === "en" ? "en-GB" : "nl-NL", { month: "long" });
  const maanden = (lijst: number[]) => lijst.map(maandNaam).join(", ");
  const nachten = (n: number) => t("nachten", { n });

  if (status !== "lid") {
    const terug = typeof window !== "undefined" ? window.location.pathname : "/prijscalculator";
    return (
      <div className="card p-6 space-y-3 relative border-primary/20">
        <div className="absolute -top-3 right-6">
          <span className="inline-flex items-center gap-1 bg-primary text-white text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
            <span aria-hidden="true">🔒</span> {tl("membersOnly")}
          </span>
        </div>
        <h2 className="font-display text-xl text-primary">{t("slotTitel")}</h2>
        <p className="text-sm text-text-secondary">{t("slotTekst")}</p>
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          {TOOLS_CONFIG.leden.lidWordenUrl && <a href={TOOLS_CONFIG.leden.lidWordenUrl} className="btn-primary text-sm text-center">{tl("wordLid")}</a>}
          <a href={`/login?next=${encodeURIComponent(terug)}`} className="text-sm text-accent hover:underline">{t("alLid")}</a>
        </div>
      </div>
    );
  }

  function toon() {
    setOpen(true);
    // Gebruik meten; blokkeert niets
    navigator.sendBeacon?.("/api/gebruik", new Blob([JSON.stringify({ tool: "prijsplan" })], { type: "application/json" }));
  }

  async function kopieer() {
    const tekst = planAlsTekst(plan, {
      kop: t("kopieKop", { jaar }),
      periode: (p) => `${bereik(p.van, p.tot)} · ${t(`seizoenen.${p.seizoen}`)} · €${p.weekdag}${p.weekend ? ` / €${p.weekend} (${t("weekend")})` : ""} · ${t("min")} ${nachten(p.minNachten)}`,
      dag: (d) => `${bereik(d.van, d.tot)} · ${d.naam} · €${d.prijs} · ${t("min")} ${nachten(d.minNachten)}`,
      extra: [t("disclaimer")],
    });
    await navigator.clipboard.writeText(tekst);
    setGekopieerd(true);
    setTimeout(() => setGekopieerd(false), 2500);
  }

  return (
    <div className="card p-5 md:p-6 space-y-5 border-accent/40 scroll-mt-20" id="prijsplan">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <span className="inline-block text-xs font-semibold bg-accent/10 text-accent px-3 py-1 rounded-full">{tl("nieuwVoorLeden")}</span>
          <h2 className="font-display text-2xl text-primary">{t("titel")}</h2>
          <p className="text-sm text-text-secondary">{t("intro", { jaar })}</p>
        </div>
      </div>

      {!open ? (
        <button onClick={toon} className="btn-primary w-full sm:w-auto">{t("toon")}</button>
      ) : (
        <ol className="space-y-5">
          <Stap nr={1} titel={t("stap1.titel")} waar={t("stap1.waar")}>
            <p>{plan.weekverhuur ? t("stap1.tekstWeek", { prijs: plan.basisprijs }) : t("stap1.tekst", { prijs: plan.basisprijs })}</p>
          </Stap>

          <Stap nr={2} titel={t("stap2.titel")} waar={plan.weekendprijs ? t("stap2.waar") : undefined}>
            <p>{plan.weekendprijs ? t("stap2.tekst", { prijs: plan.weekendprijs }) : t("stap2.tekstWeek")}</p>
          </Stap>

          <Stap nr={3} titel={t("stap3.titel")} waar={t("stap3.waar")}>
            <p>{plan.weekverhuur ? t("stap3.uitlegWeek") : t("stap3.uitleg")}</p>
            <div className="-mx-1">
              <table className="w-full text-sm mt-2">
                <thead>
                  <tr className="text-left text-xs text-text-secondary">
                    <th className="py-1.5 px-1 font-semibold">{t("kolom.periode")}</th>
                    <th className="py-1.5 px-1 font-semibold">{plan.weekverhuur ? t("kolom.perNacht") : t("kolom.weekdag")}</th>
                    {!plan.weekverhuur && <th className="py-1.5 px-1 font-semibold">{t("kolom.weekend")}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {plan.periodes.map((p) => (
                    <tr key={p.van}>
                      <td className="py-2 px-1">
                        <span className="block font-semibold text-primary whitespace-nowrap">{bereik(p.van, p.tot)}</span>
                        <span className="text-xs text-text-secondary">{t(`seizoenen.${p.seizoen}`)} · {t("min")} {nachten(p.minNachten)}</span>
                      </td>
                      <td className="py-2 px-1 font-semibold text-primary">€{p.weekdag}</td>
                      {!plan.weekverhuur && <td className="py-2 px-1 font-semibold text-primary">€{p.weekend}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Stap>

          <Stap nr={4} titel={t("stap4.titel")} waar={t("stap4.waar")}>
            <p>{t("stap4.tekst", { n: plan.standaardMinNachten })}</p>
            <p className="text-text-secondary">{plan.weekverhuur ? t("stap4.uitlegWeek") : t("stap4.uitleg")}</p>
          </Stap>

          <Stap nr={5} titel={t("stap5.titel")} waar={plan.bijzondereDagen.length ? t("stap5.waar") : undefined}>
            {plan.bijzondereDagen.length === 0 ? (
              <p>{t("stap5.geen")}</p>
            ) : (
              <>
                <p>{t("stap5.tekst")}</p>
                <ul className="divide-y divide-border mt-1">
                  {plan.bijzondereDagen.map((d) => (
                    <li key={`${d.naam}-${d.van}`} className="py-2 flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block font-semibold text-primary">{d.naam}</span>
                        <span className="text-xs text-text-secondary">{bereik(d.van, d.tot)} · {t("min")} {nachten(d.minNachten)}</span>
                      </span>
                      <span className="font-semibold text-accent whitespace-nowrap">€{d.prijs}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Stap>

          <Stap nr={6} titel={t("stap6.titel")} waar={t("stap6.waar")}>
            {plan.vroegboek.aanbevolen ? (
              <>
                <p>{t("stap6.tekst", { procent: plan.vroegboek.procent, maanden: plan.vroegboek.maanden, aantal: plan.lastMinute.rustigeMaanden.length })}</p>
                <p className="text-text-secondary">{t("stap6.letOp")}</p>
              </>
            ) : (
              <p>{t("stap6.nietNodig")}</p>
            )}
          </Stap>

          <Stap nr={7} titel={t("stap7.titel")} waar={t("stap7.waar")}>
            {plan.lastMinute.rustigeMaanden.length ? (
              <p>
                {t("stap7.tekst", { procent: plan.lastMinute.procent, dagen: plan.lastMinute.dagen, maanden: maanden(plan.lastMinute.rustigeMaanden) })}
                {plan.lastMinute.drukkeMaanden.length ? ` ${t("stap7.uit", { maanden: maanden(plan.lastMinute.drukkeMaanden) })}` : ""}
              </p>
            ) : (
              <p>{t("stap7.geenRustig", { dagen: plan.lastMinute.dagen })}</p>
            )}
          </Stap>

          <Stap nr={8} titel={t("stap8.titel")}>
            <p>{t("stap8.tekst")}</p>
          </Stap>
        </ol>
      )}

      {open && (
        <div className="border-t border-border pt-4 space-y-3">
          <p className="text-xs text-text-secondary">{t("menus")}</p>
          <p className="text-xs text-text-secondary">{t("disclaimer")}</p>
          <button onClick={kopieer} className="btn-secondary text-sm">{gekopieerd ? t("gekopieerd") : t("kopieer")}</button>
        </div>
      )}
    </div>
  );
}

function Stap({ nr, titel, waar, children }: { nr: number; titel: string; waar?: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="shrink-0 w-7 h-7 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center">{nr}</span>
      <div className="min-w-0 flex-1 space-y-1.5 text-sm text-primary">
        <p className="font-semibold text-base">{titel}</p>
        {children}
        {waar && <p className="text-xs text-text-secondary">📍 {waar}</p>}
      </div>
    </li>
  );
}
