"use client";

import { useEffect, useState } from "react";
import { KANALEN, TOOLS_CONFIG, kanaalNaam } from "@/lib/tools-config";
import { MEET_TYPES, standPerType, volgendeStap, type MeetType, type Meting } from "@/lib/woning-scores";
import { useTranslations } from "next-intl";
import { gratisDiensten, ledenDiensten } from "@/lib/diensten";

export interface DashboardWoning {
  id: string;
  naam: string;
  kanaal: string;
  url: string | null;
}

const TYPE_INFO: Record<MeetType, { tool: string; uitleg: string; actie: string }> = {
  advertentie: { tool: "Listing Optimizer", uitleg: "Hoe sterk je titel, tekst en opbouw zijn", actie: "Nu meten" },
  fotos: { tool: "Photo Optimizer", uitleg: "Lichtere, scherpere advertentiefoto's", actie: "Nu verbeteren" },
  reviews: { tool: "Host Performance Audit", uitleg: "Wat gasten over je verblijf zeggen", actie: "Nu meten" },
  prijzen: { tool: "Prijscalculator", uitleg: "Je prijsplan per seizoen", actie: "Nu berekenen" },
};

const datum = (iso: string) => new Date(iso).toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" });

function rapportLink(m: Meting): string | null {
  if (!m.rapport_id) return null;
  if (m.rapport_tabel === "listing_rapporten") return `/dashboard/listing-rapporten/${m.rapport_id}`;
  if (m.rapport_tabel === "rapporten") return `/dashboard/rapporten/${m.rapport_id}`;
  if (m.rapport_tabel === "prijscalculator_rapporten") return `/prijscalculator/resultaat/${m.rapport_id}`;
  if (m.rapport_tabel === "foto_sessies") return `/photo-optimizer/resultaat/${m.rapport_id}`;
  return null;
}

export function LedenDashboard({
  tag,
  woningen: startWoningen,
  metingen,
  gebruik,
}: {
  tag: string | null;
  woningen: DashboardWoning[];
  metingen: Meting[];
  gebruik: { totaal: number; perWoning: Record<string, number> };
}) {
  const td = useTranslations("diensten");
  const grens = TOOLS_CONFIG.fairUse.perWoningPerMaand;
  const [woningen, setWoningen] = useState(startWoningen);
  const [nieuw, setNieuw] = useState({ naam: "", kanaal: "airbnb", url: "" });
  const [toonFormulier, setToonFormulier] = useState(startWoningen.length === 0);
  const [bezig, setBezig] = useState<string | null>(null);
  const [melding, setMelding] = useState<{ woningId: string; tekst: string; verder: string } | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const [gedeeld, setGedeeld] = useState(false);

  useEffect(() => setGedeeld(localStorage.getItem("hb-starthier-delen") === "1"), []);

  const toolGebruikt = gebruik.totaal > 0 || metingen.length > 0;
  const toonStartHier = !(toolGebruikt && gedeeld);

  const voegToe = async () => {
    if (!nieuw.naam.trim()) return;
    setBezig("nieuw");
    setFout(null);
    try {
      const res = await fetch("/api/woningen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nieuw),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setWoningen((w) => [...w, data.woning]);
      setNieuw({ naam: "", kanaal: "airbnb", url: "" });
      setToonFormulier(false);
    } catch (err: any) {
      setFout(err?.message || "Opslaan mislukt");
    }
    setBezig(null);
  };

  const verberg = async (id: string) => {
    if (!confirm("Deze woning verbergen? Je rapporten blijven bewaard.")) return;
    await fetch("/api/woningen", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, gearchiveerd: true }),
    });
    setWoningen((w) => w.filter((x) => x.id !== id));
  };

  const meet = async (woning: DashboardWoning, type: MeetType) => {
    setFout(null);
    if (type === "prijzen") {
      window.location.href = `/prijscalculator?woning=${woning.id}`;
      return;
    }
    if (type === "fotos") {
      const q = new URLSearchParams({ tool: "foto", woning: woning.id });
      if (woning.url) q.set("url", woning.url);
      window.location.href = `/community?${q}`;
      return;
    }
    if (type === "reviews") {
      const q = new URLSearchParams({ tool: "hp", woning: woning.id, naam: woning.naam, kanaal: woning.kanaal });
      if (woning.url) q.set("url", woning.url);
      window.location.href = `/community?${q}`;
      return;
    }
    setBezig(`${woning.id}-${type}`);
    try {
      const res = await fetch("/api/community/start-lo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ woning_id: woning.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const verder = `/analyseer/${data.sessieId}`;
      if (data.fairUse) {
        setMelding({ woningId: woning.id, tekst: data.fairUse, verder });
        setBezig(null);
        return;
      }
      window.location.href = verder;
    } catch (err: any) {
      setFout(err?.message || "Starten mislukt");
      setBezig(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Lidbanner */}
      <div className="card p-5 bg-success/5 border-success/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-primary">
            Je bent lid: alle tools zijn gratis voor je{tag ? <span className="ml-2 text-xs font-semibold bg-accent/10 text-accent px-2 py-0.5 rounded-full align-middle">{tag}</span> : null}
          </p>
          <p className="text-sm text-text-secondary mt-1">
            Deze maand {gebruik.totaal === 1 ? "1 keer" : `${gebruik.totaal} keer`} een tool gebruikt. Afspraak: ongeveer {grens} keer per woning per maand.
          </p>
        </div>
        <a href="#diensten" className="btn-primary text-sm text-center shrink-0">Alle tools →</a>
      </div>

      {/* Start hier */}
      {toonStartHier && (
        <div className="card p-5 space-y-3">
          <h2 className="font-display text-xl text-primary">Start hier</h2>
          <p className="text-sm text-text-secondary">Twee stappen voor je eerste week.</p>
          <ul className="space-y-2">
            {TOOLS_CONFIG.startHier.stappen.map((s) => {
              const klaar = s.id === "tool" ? toolGebruikt : gedeeld;
              return (
                <li key={s.id} className="flex items-start gap-3 text-sm">
                  {s.id === "delen" ? (
                    <input
                      type="checkbox"
                      checked={gedeeld}
                      onChange={(e) => { setGedeeld(e.target.checked); localStorage.setItem("hb-starthier-delen", e.target.checked ? "1" : "0"); }}
                      className="mt-0.5 h-4 w-4 accent-[var(--color-accent,#FF6B6B)]"
                      aria-label={s.tekst}
                    />
                  ) : (
                    <span className={`mt-0.5 h-4 w-4 rounded border flex items-center justify-center text-[10px] ${klaar ? "bg-success border-success text-white" : "border-border"}`}>{klaar ? "✓" : ""}</span>
                  )}
                  <span className={klaar ? "text-text-secondary line-through" : "text-primary"}>
                    {s.tekst}
                    {s.id === "delen" && TOOLS_CONFIG.startHier.huddleUrl && (
                      <> · <a href={TOOLS_CONFIG.startHier.huddleUrl} className="text-accent hover:underline" target="_blank" rel="noreferrer">Naar de community</a></>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Alle diensten: ledentools en gratis tools */}
      <div id="diensten" className="space-y-3 scroll-mt-20">
        <div>
          <h2 className="font-display text-xl text-primary">{td("dashboardKop")}</h2>
          <p className="text-sm text-text-secondary">{td("dashboardSub")}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[...ledenDiensten(), ...gratisDiensten().filter((d) => !(d.sleutel === "prijscalculator" && TOOLS_CONFIG.ledenTools.prijsplan))].map((d) => (
            <a key={d.sleutel} href={d.ledenHref} className="card p-4 flex items-start gap-3 hover:border-accent/40 transition-colors">
              <span className="text-2xl leading-none mt-0.5" aria-hidden="true">{d.emoji}</span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-primary">{td(`${d.sleutel}.titel`)}</span>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${d.alleenLeden ? "bg-accent/10 text-accent" : "bg-success/10 text-success"}`}>
                    {d.alleenLeden ? td("inbegrepen") : td("gratis")}
                  </span>
                </span>
                <span className="block text-xs text-text-secondary mt-1 leading-snug">{td(`${d.sleutel}.tekst`)}</span>
              </span>
            </a>
          ))}
        </div>
      </div>

      {/* Mijn woningen */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl text-primary">Mijn woningen</h2>
          {!toonFormulier && (
            <button onClick={() => setToonFormulier(true)} className="btn-secondary text-xs py-1.5 px-3">+ Woning toevoegen</button>
          )}
        </div>

        {fout && <p className="text-sm text-danger">{fout}</p>}

        {toonFormulier && (
          <div className="card p-5 space-y-3">
            <p className="text-sm text-text-secondary">
              Voeg je woning toe. Daarna doorloop je per woning drie stappen: advertentie, foto&apos;s en reviews.
            </p>
            <input className="input" placeholder="Naam van de woning" value={nieuw.naam} onChange={(e) => setNieuw({ ...nieuw, naam: e.target.value })} />
            <select className="input" value={nieuw.kanaal} onChange={(e) => setNieuw({ ...nieuw, kanaal: e.target.value })}>
              {KANALEN.map((k) => <option key={k.waarde} value={k.waarde}>{k.label}</option>)}
            </select>
            <input className="input" placeholder="Link naar je advertentie (optioneel)" value={nieuw.url} onChange={(e) => setNieuw({ ...nieuw, url: e.target.value })} />
            <div className="flex gap-2">
              <button onClick={voegToe} disabled={!nieuw.naam.trim() || bezig === "nieuw"} className={`btn-primary text-sm ${!nieuw.naam.trim() ? "opacity-40 cursor-not-allowed" : ""}`}>
                {bezig === "nieuw" ? "Opslaan..." : "Woning opslaan"}
              </button>
              {woningen.length > 0 && (
                <button onClick={() => setToonFormulier(false)} className="btn-secondary text-sm">Annuleren</button>
              )}
            </div>
          </div>
        )}

        {woningen.map((w) => {
          const stand = standPerType(metingen.filter((m) => m.woning_id === w.id));
          const volgende = volgendeStap(stand);
          const keerDezeMaand = gebruik.perWoning[w.id] || 0;
          return (
            <div key={w.id} className="card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-lg text-primary truncate">{w.naam}</h3>
                  <p className="text-xs text-text-secondary">
                    {kanaalNaam(w.kanaal)} · deze maand {keerDezeMaand} van ± {grens} keer gebruikt
                  </p>
                </div>
                <button onClick={() => verberg(w.id)} className="text-xs text-text-secondary hover:underline shrink-0">Verbergen</button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {MEET_TYPES.map((type, i) => {
                  const s = stand[type];
                  const klaar = !!s.laatste;
                  const link = s.laatste ? rapportLink(s.laatste) : null;
                  const start = bezig === `${w.id}-${type}`;
                  return (
                    <div
                      key={type}
                      className={`rounded-xl border p-3 flex flex-col gap-1 ${klaar ? "bg-success/10 border-success/40" : "border-border"}`}
                    >
                      <p className={`text-xs font-semibold uppercase flex items-center gap-1.5 ${klaar ? "text-success" : "text-text-secondary"}`}>
                        <span
                          className={`h-5 w-5 rounded-full flex items-center justify-center text-[11px] shrink-0 ${klaar ? "bg-success text-white" : "border border-border"}`}
                          aria-hidden="true"
                        >
                          {klaar ? "✓" : i + 1}
                        </span>
                        {TYPE_INFO[type].tool}
                      </p>
                      {s.laatste ? (
                        <p className="text-sm text-primary">
                          {s.laatste.score != null && (
                            <>
                              <span className="text-2xl font-bold">{s.laatste.score}</span>
                              <span className="text-text-secondary">/100</span>
                              {s.trend != null && s.trend !== 0 && (
                                <span className={`ml-2 font-semibold ${s.trend > 0 ? "text-success" : "text-danger"}`}>
                                  {s.trend > 0 ? "▲" : "▼"} {Math.abs(s.trend)}
                                </span>
                              )}
                              <br />
                            </>
                          )}
                          <span className="text-xs text-text-secondary">Gedaan op {datum(s.laatste.gemeten_op)}</span>
                        </p>
                      ) : (
                        <p className="text-sm text-text-secondary py-1">{TYPE_INFO[type].uitleg}.</p>
                      )}
                      <div className="mt-auto pt-1 flex items-center justify-between gap-2">
                        {klaar && link ? (
                          <a href={link} className="text-xs font-semibold text-success hover:underline">Bekijk resultaat →</a>
                        ) : (
                          <button
                            onClick={() => meet(w, type)}
                            disabled={start}
                            className="text-xs font-semibold text-accent hover:underline disabled:opacity-40"
                          >
                            {start ? "Starten..." : klaar ? "Opnieuw →" : `${TYPE_INFO[type].actie} →`}
                          </button>
                        )}
                        {klaar && link && (
                          <button
                            onClick={() => meet(w, type)}
                            disabled={start}
                            className="text-xs text-text-secondary hover:underline disabled:opacity-40"
                          >
                            {start ? "Starten..." : "Opnieuw"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {melding?.woningId === w.id && (
                <div className="bg-warning/10 border border-warning/20 rounded-xl p-3 text-sm text-primary space-y-2">
                  <p>{melding.tekst}</p>
                  <a href={melding.verder} className="btn-secondary text-xs inline-block">Toch starten →</a>
                </div>
              )}

              <div className="bg-background rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-sm text-primary">
                  <span className="font-semibold">Volgende stap:</span> {TYPE_INFO[volgende.type].tool}{" "}
                  <span className="text-text-secondary">({volgende.reden})</span>
                </p>
                <button onClick={() => meet(w, volgende.type)} className="btn-primary text-xs py-1.5 px-3 shrink-0">
                  Start {TYPE_INFO[volgende.type].tool} →
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
