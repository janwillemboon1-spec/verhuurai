"use client";

import { useEffect, useState, type ReactNode } from "react";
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
  woningen: startWoningen,
  metingen,
  gebruik,
  resultaten,
  aantalResultaten,
}: {
  woningen: DashboardWoning[];
  metingen: Meting[];
  gebruik: { totaal: number; perWoning: Record<string, number> };
  /** Alle rapporten en sessies (Listing Optimizer, Photo Optimizer, prijzen, audits), ingeklapt onderaan. */
  resultaten: ReactNode;
  aantalResultaten: number;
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
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [toonResultaten, setToonResultaten] = useState(false);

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

  const tools = [...ledenDiensten(), ...gratisDiensten().filter((d) => !(d.sleutel === "prijscalculator" && TOOLS_CONFIG.ledenTools.prijsplan))];

  return (
    <div className="space-y-8">
      {/* Start hier: alleen zolang niet beide stappen gedaan zijn */}
      {toonStartHier && (
        <div className="card p-4 sm:p-5 space-y-2">
          <h2 className="font-display text-lg text-primary">Start hier</h2>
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

      {/* Mijn woningen */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl text-primary">Mijn woningen</h2>
          {!toonFormulier && (
            <button onClick={() => setToonFormulier(true)} className="text-sm font-semibold text-primary hover:underline">+ Woning toevoegen</button>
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
          const nogNiets = MEET_TYPES.every((t) => !stand[t].laatste);
          return (
            <div key={w.id} className="card p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <h3 className="font-display text-lg text-primary truncate">{w.naam}</h3>
                <span className="text-xs text-text-secondary shrink-0">{kanaalNaam(w.kanaal)}</span>
                <div className="relative ml-auto shrink-0">
                  <button
                    onClick={() => setMenuOpen(menuOpen === w.id ? null : w.id)}
                    className="px-2 text-lg leading-none text-text-secondary hover:text-primary"
                    aria-label={`Meer opties voor ${w.naam}`}
                    aria-expanded={menuOpen === w.id}
                  >
                    ···
                  </button>
                  {menuOpen === w.id && (
                    <div className="absolute right-0 top-full mt-1 bg-surface border border-border rounded-xl shadow-lg z-20 min-w-[180px] overflow-hidden">
                      <button
                        onClick={() => { setMenuOpen(null); verberg(w.id); }}
                        className="w-full text-left px-4 py-3 text-sm text-primary hover:bg-background"
                      >
                        Woning verbergen
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                {MEET_TYPES.map((type, i) => {
                  const s = stand[type];
                  const klaar = !!s.laatste;
                  const link = s.laatste ? rapportLink(s.laatste) : null;
                  const start = bezig === `${w.id}-${type}`;
                  // De volgende stap krijgt een rand en een knop; als alles al gedaan is, lichten we niets uit.
                  const isVolgende = !klaar && volgende.type === type;
                  return (
                    <div
                      key={type}
                      data-stap={type}
                      className={`rounded-xl border px-3 py-2.5 sm:p-3 flex flex-row flex-wrap items-center gap-x-3 gap-y-1 sm:flex-col sm:flex-nowrap sm:items-stretch ${
                        klaar ? "bg-success/10 border-success/40" : isVolgende ? "border-accent ring-2 ring-accent/10" : "border-border"
                      }`}
                    >
                      <p className={`text-xs font-semibold uppercase flex items-center gap-1.5 flex-1 sm:flex-none ${klaar ? "text-success" : "text-text-secondary"}`}>
                        <span
                          className={`h-5 w-5 rounded-full flex items-center justify-center text-[11px] shrink-0 ${klaar ? "bg-success text-white" : "border border-border"}`}
                          aria-hidden="true"
                        >
                          {klaar ? "✓" : i + 1}
                        </span>
                        {TYPE_INFO[type].tool}
                      </p>
                      {s.laatste ? (
                        <p className="text-sm text-primary order-none">
                          {s.laatste.score != null && (
                            <>
                              <span className="text-lg sm:text-2xl font-bold">{s.laatste.score}</span>
                              <span className="text-text-secondary">/100</span>
                              {s.trend != null && s.trend !== 0 && (
                                <span className={`ml-2 font-semibold ${s.trend > 0 ? "text-success" : "text-danger"}`}>
                                  {s.trend > 0 ? "▲" : "▼"} {Math.abs(s.trend)}
                                </span>
                              )}
                              <br className="hidden sm:block" />
                            </>
                          )}
                          <span className="hidden sm:inline text-xs text-text-secondary">Gedaan op {datum(s.laatste.gemeten_op)}</span>
                        </p>
                      ) : (
                        <p className="hidden sm:block text-sm text-text-secondary">{TYPE_INFO[type].uitleg}.</p>
                      )}
                      <div className="w-full sm:w-auto sm:mt-auto sm:pt-1 flex items-center justify-between gap-3 basis-full sm:basis-auto">
                        {klaar && link ? (
                          <>
                            <a href={link} className="text-xs font-semibold text-success hover:underline">Bekijk resultaat →</a>
                            <button
                              onClick={() => meet(w, type)}
                              disabled={start}
                              className="text-xs text-text-secondary hover:underline disabled:opacity-40"
                            >
                              {start ? "Starten..." : "Opnieuw"}
                            </button>
                          </>
                        ) : isVolgende ? (
                          <button
                            onClick={() => meet(w, type)}
                            disabled={start}
                            className="btn-primary text-xs py-1.5 px-3 disabled:opacity-40"
                          >
                            {start ? "Starten..." : nogNiets ? "Begin hier →" : "Volgende stap →"}
                          </button>
                        ) : (
                          <button
                            onClick={() => meet(w, type)}
                            disabled={start}
                            className="text-xs font-semibold text-text-secondary hover:text-primary hover:underline disabled:opacity-40"
                          >
                            {start ? "Starten..." : klaar ? "Opnieuw" : "Starten"}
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
            </div>
          );
        })}
      </div>

      {/* Alle tools: compacte lijst */}
      <div id="diensten" className="space-y-3 scroll-mt-20">
        <h2 className="font-display text-xl text-primary">Alle tools</h2>
        <div className="card px-4 sm:px-5 py-1 grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6">
          {tools.map((d) => (
            <a key={d.sleutel} href={d.ledenHref} className="flex items-center gap-3 py-3 border-b border-border/60 last:border-b-0 group">
              <span className="text-lg w-6 text-center shrink-0" aria-hidden="true">{d.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-primary group-hover:text-accent transition-colors">{td(`${d.sleutel}.titel`)}</span>
                <span className="block text-xs text-text-secondary truncate">{td(`${d.sleutel}.kort`)}</span>
              </span>
              <span className="text-text-secondary/60" aria-hidden="true">›</span>
            </a>
          ))}
        </div>
      </div>

      {/* Alle resultaten: ingeklapt */}
      {aantalResultaten > 0 && (
        <div id="resultaten" className="space-y-4 scroll-mt-20">
          <button
            onClick={() => setToonResultaten((v) => !v)}
            aria-expanded={toonResultaten}
            className="card w-full px-4 sm:px-5 py-3.5 flex items-center justify-between text-sm text-primary hover:border-accent/40 transition-colors"
          >
            <span>📁 Alle resultaten</span>
            <span className="text-text-secondary">{aantalResultaten} · {toonResultaten ? "Inklappen ▴" : "Bekijken ›"}</span>
          </button>
          {toonResultaten && resultaten}
        </div>
      )}

      <p className="text-xs text-text-secondary text-center">
        Deze maand {gebruik.totaal === 1 ? "1 keer" : `${gebruik.totaal} keer`} een tool gebruikt · afspraak: ongeveer {grens} keer per woning per maand
      </p>
    </div>
  );
}
