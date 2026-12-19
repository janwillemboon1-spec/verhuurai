"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { KANALEN } from "@/lib/tools-config";
import type { WoningOverzicht, WisselMetStatus } from "@/lib/kalender-db";
import type { KalenderKanaal } from "@/lib/ical";

const kanaalNaam = (k: string) => KANALEN.find((x) => x.waarde === k)?.label.replace("Ander kanaal of eigen website", "Ander kanaal") ?? k;

function KopieerKnop({ tekst, label, klaar }: { tekst: string; label: string; klaar: string }) {
  const [gekopieerd, setGekopieerd] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => { await navigator.clipboard?.writeText(tekst).catch(() => {}); setGekopieerd(true); setTimeout(() => setGekopieerd(false), 2000); }}
      className="text-xs font-semibold text-accent border border-accent/30 rounded-lg px-2.5 py-1 shrink-0 hover:bg-accent/5"
    >
      {gekopieerd ? klaar : label}
    </button>
  );
}

export function KalenderTool() {
  const t = useTranslations("kalender");
  const locale = useLocale();
  const [woningen, setWoningen] = useState<WoningOverzicht[] | null>(null);
  const [tab, setTab] = useState<"bewaking" | "wissels">("bewaking");
  const [gekozen, setGekozen] = useState<string>("");
  const [bezig, setBezig] = useState<string | null>(null);
  const [fout, setFout] = useState("");
  const [melding, setMelding] = useState("");
  const [nieuweLink, setNieuweLink] = useState<{ kanaal: KalenderKanaal; url: string }>({ kanaal: "airbnb", url: "" });
  const [nieuweWoning, setNieuweWoning] = useState("");
  const [inst, setInst] = useState({ minNachten: 2, incheckTijd: "15:00", uitcheckTijd: "10:00" });
  const [checklist, setChecklist] = useState("");
  const [schoonmaakAlles, setSchoonmaakAlles] = useState<string | null>(null);

  const datum = useCallback((d: string, metDag = false) =>
    new Date(`${d}T12:00:00`).toLocaleDateString(locale === "en" ? "en-GB" : "nl-NL", { ...(metDag ? { weekday: "short" } : {}), day: "numeric", month: "short" }), [locale]);

  const laad = useCallback(async (vers = false) => {
    setBezig(vers ? "vernieuwen" : "laden");
    try {
      const res = await fetch(`/api/kalender${vers ? "?vers=1" : ""}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setWoningen(data.woningen);
      setSchoonmaakAlles(data.schoonmaakAlles ?? null);
      setGekozen((g) => (data.woningen.some((w: WoningOverzicht) => w.id === g) ? g : data.woningen[0]?.id ?? ""));
    } catch (err) {
      setFout(err instanceof Error && err.message ? err.message : t("mislukt"));
      setWoningen((w) => w ?? []);
    }
    setBezig(null);
  }, [t]);

  useEffect(() => { laad(); }, [laad]);

  const woning = woningen?.find((w) => w.id === gekozen) ?? null;
  useEffect(() => {
    if (!woning) return;
    setInst({ minNachten: woning.instellingen.minNachten, incheckTijd: woning.instellingen.incheckTijd, uitcheckTijd: woning.instellingen.uitcheckTijd });
    setChecklist(woning.instellingen.checklist.join("\n"));
  }, [woning?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function actie(naam: string, body: Record<string, unknown>, okMelding?: string) {
    setBezig(naam); setFout(""); setMelding("");
    try {
      const res = await fetch("/api/kalender", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ woningId: gekozen, ...body }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t("mislukt"));
      if (okMelding) setMelding(okMelding);
      await laad();
      return true;
    } catch (err) {
      setFout(err instanceof Error ? err.message : t("mislukt"));
      setBezig(null);
      return false;
    }
  }

  async function woningToevoegen() {
    if (!nieuweWoning.trim()) return;
    setBezig("woning"); setFout("");
    const res = await fetch("/api/woningen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ naam: nieuweWoning, kanaal: "airbnb" }) });
    if (!res.ok) { setFout(t("mislukt")); setBezig(null); return; }
    setNieuweWoning("");
    await laad();
  }

  const alleWissels: WisselMetStatus[] = (woningen ?? []).flatMap((w) => w.wissels).sort((a, b) => a.datum.localeCompare(b.datum) || a.woningNaam.localeCompare(b.woningNaam));

  return (
    <div className="min-h-screen bg-background py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-5">
        <div>
          <h1 className="font-display text-3xl text-primary">{t("titel")}</h1>
          <p className="text-text-secondary mt-2">{t("intro")}</p>
        </div>

        <div className="card p-4 bg-warning/5 border-warning/20 text-sm">
          <p className="font-semibold text-primary">{t("disclaimerKop")}</p>
          <p className="text-text-secondary mt-1">{t("disclaimer")}</p>
        </div>

        {woningen === null ? (
          <div className="card p-6 text-center text-text-secondary">{t("laden")}</div>
        ) : woningen.length === 0 ? (
          <div className="card p-6 space-y-3">
            <h2 className="font-display text-xl text-primary">{t("geenWoningKop")}</h2>
            <p className="text-sm text-text-secondary">{t("geenWoningTekst")}</p>
            <input className="input" placeholder={t("woningNaam")} value={nieuweWoning} onChange={(e) => setNieuweWoning(e.target.value)} />
            <button onClick={woningToevoegen} disabled={!nieuweWoning.trim() || bezig === "woning"} className="btn-primary text-sm disabled:opacity-40">{t("woningToevoegen")}</button>
            {fout && <p className="text-sm text-danger">{fout}</p>}
          </div>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex gap-2 border-b border-border" role="tablist">
              {(["bewaking", "wissels"] as const).map((x) => (
                <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
                  className={`px-4 py-2 text-sm font-semibold -mb-px border-b-2 ${tab === x ? "border-accent text-primary" : "border-transparent text-text-secondary"}`}>
                  {x === "bewaking" ? t("tabBewaking") : t("tabWissels")}
                </button>
              ))}
              <button onClick={() => laad(true)} disabled={!!bezig} className="ml-auto text-xs text-accent hover:underline disabled:opacity-40 self-center">
                {bezig === "vernieuwen" ? t("laden") : t("vernieuwen")}
              </button>
            </div>

            {fout && <p className="text-sm text-danger">{fout}</p>}
            {melding && <p className="text-sm text-success">{melding}</p>}

            {tab === "bewaking" && woning && (
              <div className="space-y-5">
                {woningen.length > 1 && (
                  <label className="block">
                    <span className="text-xs font-semibold text-text-secondary uppercase">{t("kiesWoning")}</span>
                    <select className="input mt-1" value={gekozen} onChange={(e) => setGekozen(e.target.value)}>
                      {woningen.map((w) => <option key={w.id} value={w.id}>{w.naam}</option>)}
                    </select>
                  </label>
                )}

                {/* Controle */}
                <div className="card p-5 space-y-3">
                  <h2 className="font-display text-xl text-primary">{t("statusKop")}</h2>
                  {woning.feeds.length === 0 ? (
                    <p className="text-sm text-text-secondary">{t("nogGeenLinks")}</p>
                  ) : woning.dubbel.length === 0 && woning.losseNachten.length === 0 ? (
                    <p className="text-sm text-success font-semibold">✓ {t("allesGoed")}</p>
                  ) : null}
                  {!woning.compleet && woning.feeds.length > 0 && <p className="text-sm text-warning">{t("nietCompleet")}</p>}
                  {woning.dubbel.map((d, i) => (
                    <div key={`d${i}`} className="rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm">
                      <p className="font-semibold text-danger">⚠️ {t("dubbelKop")}</p>
                      <p className="text-primary mt-1">{t("dubbelTekst", { a: d.a.kanalen.map(kanaalNaam).join(" + "), b: d.b.kanalen.map(kanaalNaam).join(" + "), van: datum(d.vanaf), tot: datum(d.tot) })}</p>
                    </div>
                  ))}
                  {woning.losseNachten.map((l, i) => (
                    <div key={`l${i}`} className="rounded-xl border border-warning/30 bg-warning/5 p-3 text-sm">
                      <p className="font-semibold text-primary">🌙 {t("losKop")}</p>
                      <p className="text-primary mt-1">{t("losTekst", { van: datum(l.vanaf, true), tot: datum(l.tot, true), nachten: l.nachten, min: woning.instellingen.minNachten })}</p>
                    </div>
                  ))}
                </div>

                {/* Gekoppelde kalenders */}
                <div className="card p-5 space-y-3">
                  <h2 className="font-display text-xl text-primary">{t("linksKop")}</h2>
                  <p className="text-sm text-text-secondary">{t("linksUitleg")}</p>
                  {woning.feeds.length === 0 && <p className="text-sm text-text-secondary italic">{t("geenLinks")}</p>}
                  <ul className="space-y-2">
                    {woning.feeds.map((f) => (
                      <li key={f.id} className="rounded-xl border border-border p-3 flex items-start justify-between gap-3">
                        <div className="min-w-0 text-sm">
                          <p className="font-semibold text-primary">{kanaalNaam(f.kanaal)}</p>
                          <p className="text-xs text-text-secondary truncate">{f.link}</p>
                          {f.opgehaaldOp && (
                            <p className="text-xs text-text-secondary">{t("bijgewerkt", { tijd: new Date(f.opgehaaldOp).toLocaleTimeString(locale === "en" ? "en-GB" : "nl-NL", { hour: "2-digit", minute: "2-digit" }), aantal: f.aantal })}</p>
                          )}
                          {f.fout && <p className="text-xs text-danger">{f.fout}</p>}
                        </div>
                        <button onClick={() => confirm(t("weghalenVraag")) && actie("weg", { actie: "link-weghalen", feedId: f.id })} className="text-xs text-text-secondary hover:underline shrink-0">{t("weghalen")}</button>
                      </li>
                    ))}
                  </ul>
                  <div className="grid sm:grid-cols-[10rem_1fr_auto] gap-2 items-end">
                    <label className="block">
                      <span className="text-xs text-text-secondary">{t("kanaal")}</span>
                      <select className="input mt-1" value={nieuweLink.kanaal} onChange={(e) => setNieuweLink({ ...nieuweLink, kanaal: e.target.value as KalenderKanaal })}>
                        {KANALEN.map((k) => <option key={k.waarde} value={k.waarde}>{kanaalNaam(k.waarde)}</option>)}
                      </select>
                    </label>
                    <label className="block min-w-0">
                      <span className="text-xs text-text-secondary">{t("icalLink")}</span>
                      <input className="input mt-1" inputMode="url" placeholder="https://…ics" value={nieuweLink.url} onChange={(e) => setNieuweLink({ ...nieuweLink, url: e.target.value })} />
                    </label>
                    <button
                      onClick={async () => { if (await actie("link", { actie: "link-toevoegen", kanaal: nieuweLink.kanaal, url: nieuweLink.url })) setNieuweLink({ ...nieuweLink, url: "" }); }}
                      disabled={!nieuweLink.url.trim() || bezig === "link"}
                      className="btn-primary text-sm py-2.5 disabled:opacity-40"
                    >
                      {bezig === "link" ? t("toevoegenBezig") : t("toevoegen")}
                    </button>
                  </div>
                </div>

                {/* Komende 60 dagen */}
                {woning.feeds.length > 0 && (
                  <div className="card p-5 space-y-3">
                    <h2 className="font-display text-xl text-primary">{t("komendKop")}</h2>
                    {woning.komend.length === 0 ? (
                      <p className="text-sm text-text-secondary">{t("geenKomend")}</p>
                    ) : (
                      <ul className="divide-y divide-border">
                        {woning.komend.map((b) => {
                          const n = Math.round((Date.parse(b.eind) - Date.parse(b.start)) / 86_400_000);
                          return (
                            <li key={`${b.start}${b.eind}`} className="py-2 flex items-center justify-between gap-3 text-sm">
                              <span className="text-primary">{datum(b.start, true)} → {datum(b.eind, true)} <span className="text-text-secondary">· {t("nachten", { n })}</span></span>
                              <span className="flex items-center gap-1.5 shrink-0">
                                <span className="text-xs text-text-secondary">{b.kanalen.map(kanaalNaam).join(", ")}</span>
                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${b.soort === "boeking" ? "bg-accent/10 text-accent" : "bg-primary/10 text-primary"}`}>{b.soort === "boeking" ? t("boeking") : t("blokkade")}</span>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {/* Export */}
                <div className="card p-5 space-y-3">
                  <h2 className="font-display text-xl text-primary">{t("exportKop")}</h2>
                  <p className="text-sm text-text-secondary">{t("exportUitleg")}</p>
                  <ul className="space-y-2">
                    {(["airbnb", "booking", "vrbo", "alles"] as const).map((k) => (
                      <li key={k} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
                        <span className="text-sm text-primary">{k === "alles" ? t("exportAlles") : t("exportVoor", { kanaal: kanaalNaam(k) })}</span>
                        <KopieerKnop tekst={woning.exportLinks[k]} label={t("kopieer")} klaar={t("gekopieerd")} />
                      </li>
                    ))}
                  </ul>
                  <button onClick={() => confirm(t("nieuweExportVraag")) && actie("export", { actie: "nieuwe-link", soort: "export" })} className="text-xs text-text-secondary hover:underline">{t("nieuweExport")}</button>
                </div>

                {/* Instellingen */}
                <div className="card p-5 space-y-3">
                  <h2 className="font-display text-xl text-primary">{t("instellingenKop")}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block">
                      <span className="text-xs text-text-secondary">{t("minNachten")}</span>
                      <input type="number" min={1} max={30} className="input mt-1" value={inst.minNachten} onChange={(e) => setInst({ ...inst, minNachten: Number(e.target.value) })} />
                    </label>
                    <label className="block">
                      <span className="text-xs text-text-secondary">{t("incheck")}</span>
                      <input type="time" className="input mt-1" value={inst.incheckTijd} onChange={(e) => setInst({ ...inst, incheckTijd: e.target.value })} />
                    </label>
                    <label className="block">
                      <span className="text-xs text-text-secondary">{t("uitcheck")}</span>
                      <input type="time" className="input mt-1" value={inst.uitcheckTijd} onChange={(e) => setInst({ ...inst, uitcheckTijd: e.target.value })} />
                    </label>
                  </div>
                  <button onClick={() => actie("inst", { actie: "instellingen", ...inst }, t("opgeslagen"))} disabled={bezig === "inst"} className="btn-secondary text-sm disabled:opacity-40">{t("opslaan")}</button>
                </div>
              </div>
            )}

            {tab === "wissels" && (
              <div className="space-y-5">
                <div className="card p-5 space-y-3">
                  <h2 className="font-display text-xl text-primary">{t("wisselsKop")}</h2>
                  <p className="text-sm text-text-secondary">{t("wisselsUitleg")}</p>
                  {alleWissels.length === 0 ? (
                    <p className="text-sm text-text-secondary italic">{t("geenWissels")}</p>
                  ) : (
                    <ul className="space-y-2">
                      {alleWissels.map((w) => {
                        const totaal = woningen.find((x) => x.id === w.woningId)?.instellingen.checklist.length ?? 0;
                        return (
                          <li key={`${w.woningId}${w.datum}`} className={`rounded-xl border p-3 text-sm ${w.zelfdeDag ? "border-danger/30 bg-danger/5" : "border-border"}`}>
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-semibold text-primary">{datum(w.datum, true)} · {w.woningNaam}</p>
                                <p className="text-text-secondary">
                                  {t("uitchecken", { tijd: w.uitcheckTijd })} · {w.volgendeAankomst ? t("volgendeGast", { datum: datum(w.volgendeAankomst, true), tijd: w.incheckTijd }) : t("geenVolgende")}
                                </p>
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                {w.zelfdeDag && <span className="text-[10px] font-bold bg-danger text-white px-2 py-0.5 rounded-full">{t("zelfdeDag")}</span>}
                                <span className={`text-xs ${w.klaar ? "text-success font-semibold" : "text-text-secondary"}`}>
                                  {w.klaar ? t("klaar") : t("afgevinkt", { n: w.afgevinkt.length, totaal })}
                                </span>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {schoonmaakAlles && (
                  <div className="card p-5 space-y-3">
                    <h2 className="font-display text-xl text-primary">{t("schoonmakerAllesKop")}</h2>
                    <p className="text-sm text-text-secondary">{t("schoonmakerAllesUitleg")}</p>
                    <div className="flex items-center gap-2 rounded-xl border border-border p-3">
                      <span className="text-xs text-text-secondary truncate flex-1 min-w-0">{schoonmaakAlles}</span>
                      <KopieerKnop tekst={schoonmaakAlles} label={t("kopieer")} klaar={t("gekopieerd")} />
                      <a href={schoonmaakAlles} target="_blank" rel="noreferrer" className="text-xs font-semibold text-accent shrink-0 hover:underline">{t("openLink")}</a>
                    </div>
                    <button onClick={() => confirm(t("nieuweSchoonmaakVraag")) && actie("schoonmaak-alles", { actie: "nieuwe-link", soort: "schoonmaak-alles" })} className="text-xs text-text-secondary hover:underline">{t("nieuweSchoonmaak")}</button>
                  </div>
                )}

                {woningen.length > 1 && (
                  <label className="block">
                    <span className="text-xs font-semibold text-text-secondary uppercase">{t("kiesWoning")}</span>
                    <select className="input mt-1" value={gekozen} onChange={(e) => setGekozen(e.target.value)}>
                      {woningen.map((w) => <option key={w.id} value={w.id}>{w.naam}</option>)}
                    </select>
                  </label>
                )}

                {woning && (
                  <>
                    <div className="card p-5 space-y-3">
                      <h2 className="font-display text-xl text-primary">{woningen.length > 1 ? t("schoonmakerWoningKop", { naam: woning.naam }) : t("schoonmakerKop")}</h2>
                      <p className="text-sm text-text-secondary">{t("schoonmakerUitleg")}</p>
                      <div className="flex items-center gap-2 rounded-xl border border-border p-3">
                        <span className="text-xs text-text-secondary truncate flex-1 min-w-0">{woning.schoonmaakLink}</span>
                        <KopieerKnop tekst={woning.schoonmaakLink} label={t("kopieer")} klaar={t("gekopieerd")} />
                        <a href={woning.schoonmaakLink} target="_blank" rel="noreferrer" className="text-xs font-semibold text-accent shrink-0 hover:underline">{t("openLink")}</a>
                      </div>
                      <button onClick={() => confirm(t("nieuweSchoonmaakVraag")) && actie("schoonmaak", { actie: "nieuwe-link", soort: "schoonmaak" })} className="text-xs text-text-secondary hover:underline">{t("nieuweSchoonmaak")}</button>
                    </div>

                    <div className="card p-5 space-y-3">
                      <h2 className="font-display text-xl text-primary">{t("checklistKop")}</h2>
                      <p className="text-sm text-text-secondary">{t("checklistUitleg")}</p>
                      <textarea className="input min-h-[180px]" value={checklist} onChange={(e) => setChecklist(e.target.value)} />
                      <button onClick={() => actie("checklist", { actie: "instellingen", checklist: checklist.split("\n") }, t("opgeslagen"))} disabled={bezig === "checklist"} className="btn-secondary text-sm disabled:opacity-40">{t("opslaan")}</button>
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
