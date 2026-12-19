"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { KANALEN } from "@/lib/tools-config";
import {
  ANTWOORD_TALEN,
  CONTEXT_MAX_TEKENS,
  REVIEW_MAX_TEKENS,
  STIJL_MAX_TEKENS,
  TONEN,
  type AntwoordTaal,
  type ReviewAntwoordUitvoer,
  type Toon,
} from "@/lib/review-antwoord-prompt";

// Naam en stijlvoorbeeld van de host blijven alleen in deze browser (geen gastgegevens).
const OPSLAG_NAAM = "hb-review-antwoord-naam";
const OPSLAG_STIJL = "hb-review-antwoord-stijl";

export function ReviewAntwoordTool() {
  const t = useTranslations("reviewAntwoord");
  const tl = useTranslations("ledenTools");
  const locale = useLocale();

  const [review, setReview] = useState("");
  const [kanaal, setKanaal] = useState("airbnb");
  const [toon, setToon] = useState<Toon>("warm");
  const [taal, setTaal] = useState<AntwoordTaal>("zelfde");
  const [naam, setNaam] = useState("");
  const [context, setContext] = useState("");
  const [stijl, setStijl] = useState("");
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const [uitkomst, setUitkomst] = useState<ReviewAntwoordUitvoer | null>(null);
  const [tekst, setTekst] = useState("");
  const [gekopieerd, setGekopieerd] = useState(false);

  useEffect(() => {
    setNaam(localStorage.getItem(OPSLAG_NAAM) || "");
    setStijl(localStorage.getItem(OPSLAG_STIJL) || "");
  }, []);

  const klaar = review.trim().length >= 10 && !bezig;

  async function maakConcept() {
    setBezig(true);
    setFout("");
    setGekopieerd(false);
    localStorage.setItem(OPSLAG_NAAM, naam.trim());
    localStorage.setItem(OPSLAG_STIJL, stijl.trim());
    try {
      const res = await fetch("/api/review-antwoord", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review, kanaal, toon, taal, naam, context, stijlvoorbeeld: stijl, uiTaal: locale }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFout(data.fout ? t(`fouten.${data.fout}`) : data.error || t("fouten.mislukt"));
        return;
      }
      setUitkomst(data);
      setTekst(data.antwoord);
      setTimeout(() => document.getElementById("concept")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch {
      setFout(t("fouten.mislukt"));
    } finally {
      setBezig(false);
    }
  }

  async function kopieer() {
    await navigator.clipboard.writeText(tekst);
    setGekopieerd(true);
    setTimeout(() => setGekopieerd(false), 2500);
  }

  return (
    <div className="min-h-screen bg-background py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <Link href="/dashboard#diensten" className="text-sm text-accent hover:underline">{tl("terug")}</Link>
        <div className="space-y-2">
          <span className="inline-block text-xs font-semibold bg-accent/10 text-accent px-3 py-1 rounded-full">{tl("nieuwVoorLeden")}</span>
          <h1 className="font-display text-3xl text-primary">{t("titel")}</h1>
          <p className="text-text-secondary">{t("intro")}</p>
        </div>

        <div className="card p-5 md:p-6 space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="review" className="text-sm font-semibold text-primary">{t("reviewLabel")}</label>
            <textarea
              id="review"
              value={review}
              onChange={(e) => setReview(e.target.value)}
              rows={7}
              maxLength={REVIEW_MAX_TEKENS}
              placeholder={t("reviewPlaceholder")}
              className="input"
            />
            <p className="text-xs text-text-secondary">{t("reviewHulp")}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="kanaal" className="text-sm font-semibold text-primary">{t("kanaalLabel")}</label>
              <select id="kanaal" value={kanaal} onChange={(e) => setKanaal(e.target.value)} className="input">
                {KANALEN.map((k) => <option key={k.waarde} value={k.waarde}>{k.label}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="taal" className="text-sm font-semibold text-primary">{t("taalLabel")}</label>
              <select id="taal" value={taal} onChange={(e) => setTaal(e.target.value as AntwoordTaal)} className="input">
                {ANTWOORD_TALEN.map((w) => <option key={w} value={w}>{t(`talen.${w}`)}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-primary">{t("toonLabel")}</p>
            <div className="grid grid-cols-3 gap-2">
              {TONEN.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setToon(w)}
                  className={`px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors ${toon === w ? "border-accent bg-accent/10 text-accent" : "border-border text-text-secondary hover:border-accent/50"}`}
                >
                  {t(`tonen.${w}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="context" className="text-sm font-semibold text-primary">{t("contextLabel")}</label>
            <textarea
              id="context"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              rows={2}
              maxLength={CONTEXT_MAX_TEKENS}
              placeholder={t("contextPlaceholder")}
              className="input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="naam" className="text-sm font-semibold text-primary">{t("naamLabel")}</label>
            <input id="naam" value={naam} onChange={(e) => setNaam(e.target.value)} maxLength={60} placeholder={t("naamPlaceholder")} className="input" />
          </div>

          <details className="rounded-xl border border-border p-4" open={stijl.length > 0 ? true : undefined}>
            <summary className="text-sm font-semibold text-primary cursor-pointer">{t("stijlLabel")}</summary>
            <div className="space-y-1.5 mt-3">
              <p className="text-xs text-text-secondary">{t("stijlHulp")}</p>
              <textarea
                value={stijl}
                onChange={(e) => setStijl(e.target.value)}
                rows={4}
                maxLength={STIJL_MAX_TEKENS}
                placeholder={t("stijlPlaceholder")}
                className="input"
              />
            </div>
          </details>

          {fout && <p className="text-danger text-sm" role="alert">{fout}</p>}

          <button
            onClick={maakConcept}
            disabled={!klaar}
            className={`btn-primary w-full ${!klaar ? "opacity-40 cursor-not-allowed" : ""}`}
          >
            {bezig ? t("bezig") : uitkomst ? t("nogEenVersie") : t("maakConcept")}
          </button>
          <p className="text-xs text-text-secondary text-center">{t("privacy")}</p>
        </div>

        {uitkomst && (
          <div id="concept" className="card p-5 md:p-6 space-y-4 border-accent/40 scroll-mt-20">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="font-display text-xl text-primary">{t("conceptTitel")}</h2>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-background text-text-secondary">{t(`soorten.${uitkomst.soort}`)}</span>
            </div>
            <textarea value={tekst} onChange={(e) => setTekst(e.target.value)} rows={8} className="input" aria-label={t("conceptTitel")} />
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-xs text-text-secondary">{t("tekens", { aantal: tekst.length })}</p>
              <button onClick={kopieer} className="btn-primary text-sm">{gekopieerd ? t("gekopieerd") : t("kopieer")}</button>
            </div>
            <p className="text-xs text-text-secondary">{t("naleesTip")}</p>
            {uitkomst.opmerking && (
              <div className="bg-warning/10 border border-warning/20 rounded-xl p-3 text-sm text-primary">💡 {uitkomst.opmerking}</div>
            )}
            {uitkomst.misschienTegenRegels && (
              <div className="bg-background rounded-xl p-3 text-sm text-text-secondary">
                {t("reviewRemoverTip")}{" "}
                <Link href="/review-remover" className="text-accent font-semibold hover:underline">{t("reviewRemoverLink")}</Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
