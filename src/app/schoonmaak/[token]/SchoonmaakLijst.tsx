"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { SchoonmaakOverzicht } from "@/lib/kalender-db";

export function SchoonmaakLijst({ token, overzicht }: { token: string; overzicht: SchoonmaakOverzicht }) {
  const t = useTranslations("schoonmaak");
  const locale = useLocale();
  const [wissels, setWissels] = useState(overzicht.wissels);
  const [fout, setFout] = useState("");
  const datum = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale === "en" ? "en-GB" : "nl-NL", { weekday: "long", day: "numeric", month: "long" });

  const checklists = new Map(overzicht.woningen.map((w) => [w.id, w.checklist]));

  async function bewaar(woningId: string, d: string, afgevinkt: string[], klaar: boolean) {
    const vorige = wissels;
    setWissels((ws) => ws.map((w) => (w.woningId === woningId && w.datum === d ? { ...w, afgevinkt, klaar } : w)));
    setFout("");
    const res = await fetch(`/api/schoonmaak/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ woningId, datum: d, afgevinkt, klaar }) }).catch(() => null);
    if (!res?.ok) { setWissels(vorige); setFout(t("opslaanMislukt")); }
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">{t("titel")}</p>
        <h1 className="font-display text-3xl text-primary">{overzicht.meerdere ? t("alleWoningen") : overzicht.titel}</h1>
        {overzicht.meerdere && <p className="text-sm text-text-secondary mt-1">{overzicht.woningen.map((w) => w.naam).join(" · ")}</p>}
      </div>
      {!overzicht.compleet && <p className="card p-3 text-sm text-warning">{t("nietCompleet")}</p>}
      {fout && <p className="text-sm text-danger">{fout}</p>}
      {wissels.length === 0 && <div className="card p-5 text-text-secondary">{t("geenWissels")}</div>}
      {wissels.map((w) => {
        const checklist = checklists.get(w.woningId) ?? [];
        return (
        <section key={`${w.woningId}|${w.datum}`} className={`card p-5 space-y-3 ${w.klaar ? "opacity-70" : ""}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              {overzicht.meerdere && <p className="text-xs font-bold uppercase tracking-wide text-accent">🏠 {w.woningNaam}</p>}
              <h2 className="font-display text-xl text-primary first-letter:uppercase">{datum(w.datum)}</h2>
              <p className="text-sm text-text-secondary">{t("uitchecken", { tijd: w.uitcheckTijd })}</p>
              <p className={`text-sm ${w.zelfdeDag ? "text-danger font-semibold" : "text-text-secondary"}`}>
                {w.zelfdeDag ? t("zelfdeDag", { tijd: w.incheckTijd }) : w.volgendeAankomst ? t("volgendeGast", { datum: datum(w.volgendeAankomst), tijd: w.incheckTijd }) : t("geenVolgende")}
              </p>
            </div>
            {w.klaar && <span className="text-xs font-bold bg-success text-white px-2 py-1 rounded-full shrink-0">{t("klaarLabel")}</span>}
          </div>
          {checklist.length > 0 && (
            <ul className="space-y-1">
              {checklist.map((punt) => {
                const aan = w.afgevinkt.includes(punt);
                return (
                  <li key={punt}>
                    <label className="flex items-start gap-3 py-1.5 cursor-pointer">
                      <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[var(--color-accent,#FF6B6B)] shrink-0" checked={aan}
                        onChange={() => bewaar(w.woningId, w.datum, aan ? w.afgevinkt.filter((x) => x !== punt) : [...w.afgevinkt, punt], w.klaar)} />
                      <span className={`text-[15px] ${aan ? "line-through text-text-secondary" : "text-primary"}`}>{punt}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          <button onClick={() => bewaar(w.woningId, w.datum, w.afgevinkt, !w.klaar)} className={w.klaar ? "btn-secondary w-full text-sm" : "btn-primary w-full text-sm"}>
            {w.klaar ? t("nietKlaar") : t("klaarKnop")}
          </button>
        </section>
        );
      })}
    </div>
  );
}
